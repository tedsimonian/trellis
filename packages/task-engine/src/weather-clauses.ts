import type { ForecastDay } from '@trellis/domain';

/**
 * The weather statements this engine can prove, and the sentences they are
 * written as.
 *
 * The connective clause at the top of a job is the one string a model is ever
 * allowed to put in front of a gardener, and until this catalogue existed the
 * model wrote it as free prose. Every gate on it was a gate on form: no slot it
 * was not given, no figure it typed itself, no folk measure, no hardcoded unit,
 * nothing over the card body's cap. None of them read the forecast back and
 * asked whether the sentence was true of it, so "the ground has stayed dry for
 * a week" passed all five on a week that recorded rain.
 *
 * So the model no longer writes the sentence. This file writes it, the engine
 * proves it against the forecast days the job's own window covers, and the
 * model's whole freedom is choosing which of the proven sentences best explains
 * the job. A sentence a gardener reads is therefore this product's own, and its
 * truth is arithmetic over the forecast rather than a judgement anybody has to
 * make about prose.
 *
 * **Every condition here is a statement the forecast settles on its own terms,
 * with no threshold this repository invented.** A frost band is derived in one
 * place from the probability and is read as it stands; rain is rain where the
 * source published any depth at all; and the drying statement is the source's
 * own reference evapotranspiration read against the source's own precipitation,
 * which `forecastDaySchema` says in as many words is why both are carried in
 * the same unit. A statement that needed a number chosen here would be a
 * synthesised fact wearing a proof, which is the defect this catalogue exists
 * to close rather than a shape it may take.
 *
 * The catalogue is deliberately short. What makes a clause worth offering is
 * that it is true and that it argues for the job, and the eleven templates
 * carrying a writable clause are sowings, hardening-off days, a planting out, a
 * graft and two waterings; no safety-critical template declares a writable slot
 * at all, which is why nothing here states that frost is coming.
 */

/** One statement, and the sentence the product states it as. */
export interface WeatherStatement {
  /** What the statement is, for the catalogue's own tests and nothing else. */
  readonly id: string;
  /**
   * Whether the forecast days the job's window covers bear it out.
   *
   * Never asked of an empty run of days. A statement over no days at all would
   * be established by absence, which is exactly the synthesis this catalogue
   * refuses; `establishedWeatherClauses` holds that gate so no entry has to.
   */
  readonly holds: (days: readonly ForecastDay[]) => boolean;
  /**
   * The sentence, as a line of the catalogue rather than as finished prose.
   *
   * No entry names a slot, because a statement true of every job that gets
   * offered it cannot depend on one job's own figures. That also keeps every
   * entry safe to offer beside any template's own fallback clause, whose slots
   * are the one template's and not this catalogue's.
   */
  readonly clause: string;
}

/** The whole of what the engine can say about the weather in a job's window. */
export const WEATHER_STATEMENTS: readonly WeatherStatement[] = [
  {
    id: 'no_frost_in_the_window',
    holds: (days) => days.every((day) => day.frost_band === 'none'),
    clause: 'No frost is in the forecast between now and the last day to do this.',
  },
  {
    id: 'rain_before_the_window_closes',
    holds: (days) => days.some((day) => day.precipitation_mm > 0),
    clause: 'Rain is forecast before the last day to do this.',
  },
  {
    id: 'no_rain_in_the_window',
    holds: (days) => days.every((day) => day.precipitation_mm === 0),
    clause: 'No rain at all is forecast between now and the last day to do this.',
  },
  {
    id: 'the_window_dries_the_ground',
    holds: driesTheGround,
    clause:
      'The forecast takes more water back out of the ground than it puts in before the last day to do this.',
  },
];

/**
 * Whether the days take more water out of the ground than they put back.
 *
 * Read off the source's own two figures rather than off a rule of thumb: the
 * forecast publishes reference evapotranspiration, which is the depth a short
 * grass reference surface loses in a day, in millimetres, which is the unit the
 * precipitation is carried in for exactly this comparison. A strict inequality,
 * because the claim is a direction and not a size.
 *
 * A day that publishes no evapotranspiration at all withdraws the statement
 * rather than counting as nought. Null is nobody having said, and a sum that
 * treated it as no loss would state a drier window than the forecast did.
 */
function driesTheGround(days: readonly ForecastDay[]): boolean {
  let lost = 0;
  let gained = 0;
  for (const day of days) {
    const evapotranspiration = day.reference_evapotranspiration_mm;
    if (evapotranspiration === null) return false;
    lost += evapotranspiration;
    gained += day.precipitation_mm;
  }
  return lost > gained;
}

/**
 * The clauses the forecast bears out over one job's window.
 *
 * @param days - The forecast days the window covers, which the caller filters.
 * @returns The sentence for every statement that holds, in catalogue order.
 */
export function establishedWeatherClauses(days: readonly ForecastDay[]): readonly string[] {
  if (days.length === 0) return [];
  return WEATHER_STATEMENTS.filter((statement) => statement.holds(days)).map(
    (statement) => statement.clause,
  );
}
