import {
  FORECAST_HORIZON_DAYS,
  forecastSchema,
  type Forecast,
  type ForecastDay,
  type TemperatureSource,
} from '@trellis/domain';
import { readOpenMeteo } from '@trellis/open-meteo';
import { z } from 'zod';

import { MULTI_MODEL_MEMBERS, type FrostProbabilityProvider } from './frost.js';

/**
 * The soil temperature band that contains the reference depth.
 *
 * The forecast endpoint publishes fixed bands. 0 to 7 cm is the one that
 * contains the 6 cm reference depth the sowing rules use, so it is read
 * directly rather than interpolated between two bands.
 */
const SOIL_TEMPERATURE_VARIABLE = 'soil_temperature_0_to_7cm_mean';

/** Probability of precipitation arrives as a percentage and the domain wants a fraction. */
const PERCENT_TO_FRACTION = 100;

/**
 * The two halves a set is split into to find its middle.
 *
 * Named because it is the same two in three places in `median`: the index of
 * the middle, the parity test, and the mean of the two middle readings.
 */
const EVEN_SPLIT = 2;

/**
 * The daily variables the per-model request asks each model for.
 *
 * The minimum is what the frost probability counts below freezing, and the pair
 * is what the day's stated temperature takes a median of. One request carries
 * both, so the median costs no extra call.
 */
const MEMBER_VARIABLES = ['temperature_2m_min', 'temperature_2m_max'] as const;

/**
 * The two daily variables the sunshine share is computed from.
 *
 * Open-Meteo publishes both as a duration in seconds on the forecast and the
 * archive alike, so one derivation serves the live path and the replayed one.
 */
const SUNSHINE_VARIABLES = 'sunshine_duration,daylight_duration';

/**
 * The daily wind variable, and the unit it is asked for in.
 *
 * The strongest sustained ten metre wind of the day. Open-Meteo defaults to
 * kilometres per hour and the request names the unit anyway, because a stored
 * figure whose unit came from a default would change meaning the day the
 * default did. `wind_gusts_10m_max` is deliberately not asked for: the
 * reanalysis archive publishes no gust, so a recording could never carry one.
 */
const WIND_VARIABLE = 'wind_speed_10m_max';

/** The query parameter that fixes the wind unit, in Open-Meteo's own spelling. */
export const WIND_SPEED_UNIT_PARAMETER = 'wind_speed_unit';

/** Kilometres per hour, which is what `wind_speed_max_kmh` is named after. */
export const WIND_SPEED_UNIT = 'kmh';

/**
 * The daily evapotranspiration variable.
 *
 * FAO-56 reference evapotranspiration in millimetres, which the source computes
 * from hourly radiation, temperature, humidity and wind. It is asked for
 * instead of a humidity variable because it is a depth of water rather than a
 * ratio against temperature; `packages/domain/src/weather.ts` carries the whole
 * reason on the field itself.
 */
const EVAPOTRANSPIRATION_VARIABLE = 'et0_fao_evapotranspiration';

/** What one forecast request needs to know. */
export interface ForecastRequest {
  readonly host: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly cellKey: string;
  readonly timeoutMs: number;
  readonly provider: FrostProbabilityProvider;
  /** Present only on a paid plan, and never required on the free tier. */
  readonly apiKey?: string | undefined;
}

const dailySchema = z.object({
  time: z.array(z.string()),
  temperature_2m_min: z.array(z.number().nullable()),
  temperature_2m_max: z.array(z.number().nullable()),
  precipitation_sum: z.array(z.number().nullable()),
  precipitation_probability_max: z.array(z.number().nullable()).optional(),
  sunshine_duration: z.array(z.number().nullable()).optional(),
  daylight_duration: z.array(z.number().nullable()).optional(),
  [WIND_VARIABLE]: z.array(z.number().nullable()).optional(),
  [EVAPOTRANSPIRATION_VARIABLE]: z.array(z.number().nullable()).optional(),
  [SOIL_TEMPERATURE_VARIABLE]: z.array(z.number().nullable()).optional(),
});

const forecastResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  daily: dailySchema,
});

/** One per-model minimum series, keyed by the suffix Open-Meteo appends. */
const memberResponseSchema = z.object({
  daily: z.record(z.string(), z.union([z.array(z.string()), z.array(z.number().nullable())])),
});

function buildUrl(request: ForecastRequest, path: string, params: Record<string, string>): URL {
  const url = new URL(path, request.host);
  url.searchParams.set('latitude', String(request.latitude));
  url.searchParams.set('longitude', String(request.longitude));
  url.searchParams.set('timezone', request.timezone);
  // Hard truncation at the source, so no caller downstream can reason over a
  // day past the horizon. A sixteen day series is not sixteen days of
  // information: past about day seven the ensemble spread stops growing, which
  // means the model has converged on climatology.
  url.searchParams.set('forecast_days', String(FORECAST_HORIZON_DAYS));
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  if (request.apiKey !== undefined) url.searchParams.set('apikey', request.apiKey);
  return url;
}

/** The three readings a day row cannot be built without. */
interface CompleteReading {
  readonly minimum: number;
  readonly maximum: number;
  readonly precipitation: number;
}

/**
 * Reads one day's three required temperatures and rainfall.
 *
 * A day the API could not give a complete reading for is dropped, never
 * completed from a neighbouring day. A guessed number reads exactly like a
 * measured one once it is in a task.
 *
 * @returns The three readings, or null when any one of them is missing.
 */
function completeReadingAt(
  aggregate: z.infer<typeof forecastResponseSchema>,
  index: number,
): CompleteReading | null {
  // Coalesced to null so a missing index and a null reading are one case,
  // which keeps the guard below a strict equality check.
  const minimum = aggregate.daily.temperature_2m_min[index] ?? null;
  const maximum = aggregate.daily.temperature_2m_max[index] ?? null;
  const precipitation = aggregate.daily.precipitation_sum[index] ?? null;
  if (minimum === null || maximum === null || precipitation === null) return null;
  return { minimum, maximum, precipitation };
}

/**
 * One day's value of a daily series the source may have omitted entirely.
 *
 * Two absences collapse into one answer here: a variable the response did not
 * carry at all, and a day inside it the source published nothing for. Both mean
 * the same thing to every reader downstream, which is that there is no number,
 * and neither is ever filled in from a neighbour.
 *
 * @param series - The daily series, or undefined when the response omitted it.
 * @param index - The day's position in the series.
 * @returns The value, or null.
 */
function optionalReadingAt(
  series: readonly (number | null)[] | undefined,
  index: number,
): number | null {
  return series?.[index] ?? null;
}

/**
 * The share of a day's daylight that carried direct sun, or null.
 *
 * Null rather than zero wherever the answer cannot be computed, because a day
 * with no sunshine and a day the source said nothing about are different facts
 * and the ventilation rule treats them differently: the first is a reason to
 * stay quiet and the second is a reason to hold and say why.
 *
 * @param sunshineSeconds - Seconds of direct sun, or null.
 * @param daylightSeconds - Seconds between sunrise and sunset, or null.
 * @returns The share, clamped to 1 so a rounding artefact cannot leave the range.
 */
export function sunshineFraction(
  sunshineSeconds: number | null,
  daylightSeconds: number | null,
): number | null {
  if (sunshineSeconds === null || daylightSeconds === null) return null;
  if (daylightSeconds <= 0) return null;
  return Math.min(1, sunshineSeconds / daylightSeconds);
}

/**
 * One day's readings of one daily variable, from every model that reported one.
 *
 * A model that answered nothing for that day is dropped rather than counted as
 * a zero, because a missing reading and a reading of zero are different facts.
 *
 * @param members - The per-model response.
 * @param variable - The daily variable Open-Meteo suffixes with the model name.
 * @param index - The day's position in the series.
 * @returns One number per model that answered, in the order the members are declared.
 */
function memberReadingsAt(
  members: z.infer<typeof memberResponseSchema>,
  variable: string,
  index: number,
): number[] {
  return MULTI_MODEL_MEMBERS.map((model) => {
    const series = members.daily[`${variable}_${model}`];
    const value = Array.isArray(series) ? series[index] : undefined;
    return typeof value === 'number' ? value : null;
  }).filter((value): value is number => value !== null);
}

/**
 * The middle of a set of readings, averaging the two middles on an even count.
 *
 * Averaging the two middles is what makes this the median of an even sample
 * rather than an arbitrary pick of one side, which matters here because the
 * sample is four models and is even whenever all four answer.
 *
 * @param values - The readings, in any order.
 * @returns The median, or null when there is nothing to take a median of.
 */
export function median(values: readonly number[]): number | null {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / EVEN_SPLIT);
  const upper = sorted[middle];
  // Undefined only where there was nothing to take a median of.
  if (upper === undefined) return null;
  // An odd count has one middle reading, so both halves read the same one and
  // the mean below returns it unchanged. An even count takes the two either
  // side of the split and averages them.
  const lower = sorted[sorted.length % EVEN_SPLIT === 1 ? middle : middle - 1] ?? upper;
  return (lower + upper) / EVEN_SPLIT;
}

/**
 * How many days the aggregate response gave a complete reading for.
 *
 * The count before the member models are consulted at all, which is what the
 * mapping's own output is checked against: every one of these days is meant to
 * come back as a row, so the two counts agreeing is the invariant and a short
 * aggregate is the ordinary answer a host gives at the edge of its own horizon.
 *
 * @param aggregate - The multi-model aggregate response.
 * @returns How many of its days carry a minimum, a maximum and a rainfall.
 */
function completeAggregateDays(aggregate: z.infer<typeof forecastResponseSchema>): number {
  return aggregate.daily.time.filter((_, index) => completeReadingAt(aggregate, index) !== null)
    .length;
}

/**
 * Refuses a forecast this code emptied or shortened, and never one the host did.
 *
 * **The two are different failures and only one of them is ours.** A host that
 * gave no complete day of its own has answered short, which is ordinary at the
 * edge of its horizon and is handed back as the short forecast it is; nothing
 * here can improve on it and refusing it would turn a quiet day into an outage.
 * A host that gave complete days none of which survived the mapping is this code
 * losing a whole forecast, and every layer below accepts an empty day list in
 * silence: a first season planned over no weather, with no sentence saying why.
 * So the count the host supplied is what the result is judged against, and the
 * judgement is skipped entirely where the host supplied nothing.
 *
 * Every complete day produces a row today, whether or not a national model
 * answered for it, so nothing in the mapping as it stands can fail this. That is
 * the point: it is the invariant the mapping is written to, stated once so a
 * later `continue` inside that loop stops a season rather than shortening one.
 *
 * @param cellKey - The cell the forecast was fetched for, for the message.
 * @param mapped - How many rows the mapping produced.
 * @param complete - How many days the host gave a complete reading for.
 * @throws {Error} When the host gave complete days and the mapping lost any.
 */
export function refuseWhatTheMappingLost(cellKey: string, mapped: number, complete: number): void {
  if (complete === 0 || mapped === complete) return;
  throw new Error(
    `Open-Meteo answered with a forecast for ${cellKey} carrying ${String(complete)} complete days and only ${String(mapped)} of them survived the mapping. Every complete day is meant to survive it, so planning a season against what is left would leave a gardener holding a plan built on days this code dropped without saying so.`,
  );
}

/** One stated temperature, and the reading it was taken from. */
interface StatedTemperature {
  readonly celsius: number;
  readonly source: TemperatureSource;
}

/**
 * One of a day's two stated temperatures, with where it came from beside it.
 *
 * The median across the national models that answered, falling back to the
 * aggregate series only where none of them did. The aggregate is Open-Meteo's
 * `best_match`, which picks a different national model per location and was
 * measured 6 C cold at Seoul, so it is the last resort rather than the reading.
 *
 * The figure and its label are decided here together rather than in two
 * expressions, because a label worked out separately from the value it
 * describes is free to disagree with it, and a row a later reader cannot trust
 * the provenance of is no better than a row that carries none.
 *
 * @param memberReadings - This day's reading of one variable, per model that answered.
 * @param aggregateReading - The aggregate series' own reading for the same day.
 * @returns The temperature to state, and which of the two it is.
 */
function statedTemperature(
  memberReadings: readonly number[],
  aggregateReading: number,
): StatedTemperature {
  const middle = median(memberReadings);
  if (middle === null) return { celsius: aggregateReading, source: 'aggregate' };
  return { celsius: middle, source: 'multi_model_median' };
}

/**
 * Turns two Open-Meteo responses into the day rows the engine reads.
 *
 * Split out of the fetch so it can be tested against a recorded response: the
 * mapping is where the frost probability is computed and where a partial
 * response has to be dropped rather than filled in, and neither is worth
 * proving only against a live API.
 *
 * @param aggregate - The multi-model aggregate response.
 * @param members - The per-model minimum and maximum temperature response.
 * @param provider - The frost probability provider in force.
 * @returns One row per day the aggregate gave a complete reading for. A day no
 *          national model answered for keeps its place and carries no frost
 *          probability, band or member count rather than a nought.
 */
export function toForecastDays(
  aggregate: z.infer<typeof forecastResponseSchema>,
  members: z.infer<typeof memberResponseSchema>,
  provider: FrostProbabilityProvider,
): ForecastDay[] {
  const daily = aggregate.daily;
  const days: ForecastDay[] = [];

  daily.time.forEach((date, index) => {
    const reading = completeReadingAt(aggregate, index);
    if (reading === null) return;
    const { minimum, maximum, precipitation } = reading;

    const memberMinima = memberReadingsAt(members, MEMBER_VARIABLES[0], index);
    const frost = provider.compute(memberMinima);
    const statedMinimum = statedTemperature(memberMinima, minimum);
    const statedMaximum = statedTemperature(
      memberReadingsAt(members, MEMBER_VARIABLES[1], index),
      maximum,
    );
    const rainProbability = optionalReadingAt(daily.precipitation_probability_max, index);
    days.push({
      date,
      temperature_min_c: statedMinimum.celsius,
      temperature_max_c: statedMaximum.celsius,
      precipitation_mm: precipitation,
      precipitation_probability:
        rainProbability === null ? null : rainProbability / PERCENT_TO_FRACTION,
      soil_temperature_c: optionalReadingAt(daily[SOIL_TEMPERATURE_VARIABLE], index),
      sunshine_fraction: sunshineFraction(
        optionalReadingAt(daily.sunshine_duration, index),
        optionalReadingAt(daily.daylight_duration, index),
      ),
      wind_speed_max_kmh: optionalReadingAt(daily[WIND_VARIABLE], index),
      reference_evapotranspiration_mm: optionalReadingAt(daily[EVAPOTRANSPIRATION_VARIABLE], index),
      temperature_min_source: statedMinimum.source,
      temperature_max_source: statedMaximum.source,
      // A day no national model answered for keeps its place and says that
      // nobody answered. Writing nought over that silence would tell the engine
      // every model agreed the night is safe, which raises no warning and takes
      // a bed of tender plants with it; dropping the day instead would leave a
      // gap in a series several readers walk by position, and each of those
      // then states a span no source supplied. The resolution is the provider's
      // own either way, because it says which path was asked.
      ...(frost === null
        ? {
            frost_probability: null,
            frost_band: null,
            frost_probability_resolution: provider.resolution,
            frost_member_count: 0,
          }
        : {
            frost_probability: frost.probability,
            frost_band: frost.band,
            frost_probability_resolution: frost.resolution,
            frost_member_count: frost.memberCount,
          }),
    });
  });

  return days;
}

/**
 * Fetches a seven day forecast with a frost probability on every day.
 *
 * Two requests: the aggregate series, and one multi-model request that returns
 * a separate minimum and maximum temperature series per national model. The
 * second is what turns a deterministic minimum into a probability, which is the
 * difference between a warning and silence when a forecast reads 0.7 C and a
 * third of the models are below freezing, and it is what the day's own stated
 * temperature is the median of.
 *
 * Both reads go through `readOpenMeteo`, so one blink of the forecast host is a
 * longer pause rather than a lost forecast. It is the same vendor and the same
 * free tier the archive read already retried, and until this shared the policy a
 * gardener who answered seven onboarding questions could reach the end of them
 * and be given no forecast at all. `timeoutMs` stays the ceiling on one attempt,
 * so the worst case is that ceiling three times over plus the backoff: thirty
 * seconds and a bit at the phone's ten second forecast ceiling, and just over a
 * minute at the command line's twenty second default. The two reads run
 * together, so that is the worst case for the pair and not for each in turn.
 *
 * @param request - Host, coordinate, timeout and the frost provider to use.
 * @param issuedAt - When the forecast was retrieved, injected rather than read.
 * @returns The forecast, truncated to the trustworthy horizon.
 * @throws {Error} When every attempt blinked, on a status no attempt would clear, on a response the schema rejects, or when a day the aggregate gave a complete reading for did not survive the mapping.
 */
export async function fetchForecast(request: ForecastRequest, issuedAt: Date): Promise<Forecast> {
  const aggregateUrl = buildUrl(request, '/v1/forecast', {
    daily:
      `temperature_2m_min,temperature_2m_max,precipitation_sum,precipitation_probability_max,` +
      `${SUNSHINE_VARIABLES},${WIND_VARIABLE},${EVAPOTRANSPIRATION_VARIABLE},${SOIL_TEMPERATURE_VARIABLE}`,
    [WIND_SPEED_UNIT_PARAMETER]: WIND_SPEED_UNIT,
  });
  const memberUrl = buildUrl(request, '/v1/forecast', {
    daily: MEMBER_VARIABLES.join(','),
    models: MULTI_MODEL_MEMBERS.join(','),
  });

  const [aggregateRaw, memberRaw] = await Promise.all([
    readOpenMeteo(aggregateUrl, request.timeoutMs),
    readOpenMeteo(memberUrl, request.timeoutMs),
  ]);

  const aggregate = forecastResponseSchema.parse(aggregateRaw);
  const members = memberResponseSchema.parse(memberRaw);
  const days = toForecastDays(aggregate, members, request.provider);

  refuseWhatTheMappingLost(request.cellKey, days.length, completeAggregateDays(aggregate));

  return forecastSchema.parse({
    cell_key: request.cellKey,
    latitude: aggregate.latitude,
    longitude: aggregate.longitude,
    timezone: aggregate.timezone,
    issued_at: issuedAt.toISOString(),
    provenance:
      `Open-Meteo forecast endpoint, ${String(FORECAST_HORIZON_DAYS)} days, daily temperature the ` +
      `median of and frost probability from ${String(MULTI_MODEL_MEMBERS.length)} national models ` +
      `(${MULTI_MODEL_MEMBERS.join(', ')}), retrieved ${issuedAt.toISOString()}.`,
    days: days.slice(0, FORECAST_HORIZON_DAYS),
  });
}
