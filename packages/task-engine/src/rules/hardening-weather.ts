import {
  addDays,
  type CalendarDay,
  type ForecastDay,
  FORECAST_HORIZON_DAYS,
  type HardeningWeatherCause,
  differenceInDays,
  formatIsoDate,
  parseIsoDate,
  frostWasAnswered,
  FROST_THRESHOLD_C,
  percentOf,
} from '@trellis/domain';
import {
  type GenerationContext,
  passDay,
  type ResolvedPlanting,
  type WeatherBefore,
} from '../context.js';
import { isFrostyNight, PROTECTIVE_FROST_BANDS } from '../frost-anchor.js';
import { HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C, type HardeningStep } from '../hardening.js';
import { type HoldWords, stated, todaysForecast } from './builder.js';

function waitingOnWeather(
  reason: string,
  cause: HardeningWeatherCause,
  said: string | null = null,
): HoldWords {
  return { reason, said, note: { kind: 'hardening_waits_for_weather', cause } };
}
import { frostHoldsPlantOutOn, isColdTender } from './cold-night.js';

// decisions/0097: why a measured past day near the hold line counts as held.
const MEASURED_DAY_MARGIN_C = 3;

/** The ETCCDI index of heavy precipitation days counts a day with 10 mm or more. */
const HEAVY_RAIN_DAY_MM = 10;

const NOTHING_SAID_ABOUT_TONIGHT = "the forecast didn't say if tonight would be frosty";

function nothingIsForecastForToday(context: GenerationContext, step: HardeningStep): HoldWords {
  if (step.phase === 'overnight') {
    return waitingOnWeather(
      `the forecast holds no row for ${context.today}, so nothing says whether a night out is safe, and a night out is the one thing that would undo the whole run`,
      'frost_unknown',
      NOTHING_SAID_ABOUT_TONIGHT,
    );
  }
  return waitingOnWeather(
    `the forecast holds no row for ${context.today}, so nothing says whether the day reaches the ${stated(context, HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C, 'C')} a soft plant goes outside above`,
    'warmth_unknown',
  );
}

function tooColdToStayOut(item: ResolvedPlanting, night: ForecastDay): boolean {
  return (
    isColdTender(item.crop, item.planting) &&
    night.temperature_min_c < HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C
  );
}

function overnightWeatherHold(
  context: GenerationContext,
  item: ResolvedPlanting,
  today: ForecastDay,
): HoldWords | null {
  if (!frostWasAnswered(today)) {
    return waitingOnWeather(
      `no national model gave a minimum temperature for tonight, so nothing says whether a night out is safe, and a night out is the one thing that would undo the whole run`,
      'frost_unknown',
      NOTHING_SAID_ABOUT_TONIGHT,
    );
  }
  if (PROTECTIVE_FROST_BANDS.includes(today.frost_band)) {
    return waitingOnWeather(
      `frost is ${String(Math.round(percentOf(today.frost_probability)))} percent likely tonight, and a night out is the one thing that would undo the whole run`,
      'frost',
    );
  }
  return tooColdToStayOut(item, today)
    ? waitingOnWeather(
        `tonight's low is ${stated(context, today.temperature_min_c, 'C')}, and a tender plant does not stay out below ${stated(context, HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C, 'C')}`,
        'cold_night',
      )
    : null;
}

/**
 * Reports whether today stays under the 45 F floor NC State and Maryland both publish for putting
 * tender seedlings out.
 */
function isTooCoolByDay(today: ForecastDay): boolean {
  return today.temperature_max_c < HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C;
}

/**
 * Reports whether today is a heavy rain day, as the ETCCDI index of heavy precipitation days counts
 * one.
 */
function isHeavyRainDay(today: ForecastDay): boolean {
  return today.precipitation_mm >= HEAVY_RAIN_DAY_MM;
}

function daytimeWeatherHold(context: GenerationContext, today: ForecastDay): HoldWords | null {
  if (!isTooCoolByDay(today)) return null;
  return waitingOnWeather(
    `today only reaches ${stated(context, today.temperature_max_c, 'C')}, and a soft plant does not go outside below ${stated(context, HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C, 'C')}`,
    'cold_day',
  );
}

function heavyRainHold(context: GenerationContext, today: ForecastDay): HoldWords | null {
  return isHeavyRainDay(today)
    ? waitingOnWeather(
        `${stated(context, today.precipitation_mm, 'mm')} of rain is forecast today, and heavy rain batters a soft plant that has not been outside long`,
        'rain',
      )
    : null;
}

function weatherHoldOn(
  context: GenerationContext,
  item: ResolvedPlanting,
  step: HardeningStep,
  day: ForecastDay,
): HoldWords | null {
  const phaseHold =
    step.phase === 'overnight'
      ? overnightWeatherHold(context, item, day)
      : daytimeWeatherHold(context, day);
  return phaseHold ?? heavyRainHold(context, day);
}

export function hardeningWeatherHold(
  context: GenerationContext,
  item: ResolvedPlanting,
  step: HardeningStep,
): HoldWords | null {
  const today = todaysForecast(context);
  if (today === undefined) {
    return context.forecastReach === 'stops_short_of_today'
      ? null
      : nothingIsForecastForToday(context, step);
  }
  return weatherHoldOn(context, item, step, today);
}

function temperatureHoldsTheStep(
  item: ResolvedPlanting,
  step: HardeningStep,
  day: ForecastDay,
): boolean {
  if (step.phase !== 'overnight') return isTooCoolByDay(day);
  return isFrostyNight(day) || tooColdToStayOut(item, day);
}

function forecastHoldsTheStep(
  item: ResolvedPlanting,
  step: HardeningStep,
  day: ForecastDay | undefined,
): boolean {
  if (day === undefined) return false;
  return isHeavyRainDay(day) || temperatureHoldsTheStep(item, step, day);
}

/**
 * Reports whether a measured past day came within a margin of a line that holds the step. A
 * measured day can come in just above the line its forecast held at, so a day near the line counts
 * as held.
 */
function measuredNearTheHoldLine(
  item: ResolvedPlanting,
  step: HardeningStep,
  day: ForecastDay,
): boolean {
  if (step.phase !== 'overnight') {
    return day.temperature_max_c < HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C + MEASURED_DAY_MARGIN_C;
  }
  if (day.temperature_min_c < FROST_THRESHOLD_C + MEASURED_DAY_MARGIN_C) return true;
  return (
    isColdTender(item.crop, item.planting) &&
    day.temperature_min_c < HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C + MEASURED_DAY_MARGIN_C
  );
}

function heldOnRow(
  context: GenerationContext,
  item: ResolvedPlanting,
  step: HardeningStep,
  before: WeatherBefore,
  day: ForecastDay,
): boolean {
  if (weatherHoldOn(context, item, step, day) !== null) return true;
  return before.rows === 'as_measured' && measuredNearTheHoldLine(item, step, day);
}

function heldOnDayGone(
  context: GenerationContext,
  item: ResolvedPlanting,
  step: HardeningStep,
  date: CalendarDay,
): boolean {
  const before = context.weatherBefore;
  if (before === undefined) return false;
  const day = before.days.on(date);
  return day === undefined
    ? aDayLeftOutBetweenRows(context, before, date)
    : heldOnRow(context, item, step, before, day);
}

function aDayLeftOutBetweenRows(
  context: GenerationContext,
  before: WeatherBefore,
  date: CalendarDay,
): boolean {
  const on = parseIsoDate(date);
  const dayAfter = formatIsoDate(addDays(on, 1));
  return (
    before.days.on(formatIsoDate(addDays(on, -1))) !== undefined &&
    (before.days.on(dayAfter) ?? context.forecast.days.on(dayAfter)) !== undefined
  );
}

export function daysHeldForWeather(
  context: GenerationContext,
  item: ResolvedPlanting,
  step: HardeningStep,
  lastStepOn: Date,
): number {
  const daysBetween = differenceInDays(lastStepOn, passDay(context)) - 1;
  let held = 0;
  for (let offset = 1; offset <= daysBetween; offset += 1) {
    if (heldOnDayGone(context, item, step, formatIsoDate(addDays(lastStepOn, offset)))) held += 1;
  }
  return held;
}

function stepGoesAheadOn(
  context: GenerationContext,
  item: ResolvedPlanting,
  step: HardeningStep,
  from: Date,
): Date {
  let day = from;
  for (let held = 0; held < FORECAST_HORIZON_DAYS; held += 1) {
    if (!forecastHoldsTheStep(item, step, context.forecast.days.on(formatIsoDate(day)))) break;
    day = addDays(day, 1);
  }
  return day;
}

function firstPlantOutDayClearOfFrost(
  context: GenerationContext,
  item: ResolvedPlanting,
  from: Date,
): Date {
  let out = from;
  for (let held = 0; held < FORECAST_HORIZON_DAYS; held += 1) {
    if (!frostHoldsPlantOutOn(context, item.crop, item.planting, out)) break;
    out = addDays(out, 1);
  }
  return out;
}

export function plantingOutAfterTheForecast(
  context: GenerationContext,
  item: ResolvedPlanting,
  stepsLeft: readonly HardeningStep[],
  plantOut: Date,
): Date {
  let finishes = passDay(context);
  for (const step of stepsLeft) {
    finishes = addDays(stepGoesAheadOn(context, item, step, finishes), 1);
  }
  return firstPlantOutDayClearOfFrost(
    context,
    item,
    finishes.getTime() > plantOut.getTime() ? finishes : plantOut,
  );
}
