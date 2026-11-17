import type { CalendarDay } from './brands.js';
import { RECENT_RAIN_DAYS, SENSOR_DAY_COVERAGE_FLOOR } from './constants.js';
import { addDays, differenceInDays, formatIsoDate, parseIsoDate } from './clock.js';
import type { Forecast, ForecastDay, RecentRainDay } from './weather.js';

// The source leaves out a day it has an incomplete reading for, so rows can skip a date and a row's position is never a calendar fact.
export interface ForecastDays {
  on(date: CalendarDay): ForecastDay | undefined;
  dayAfter(date: CalendarDay): ForecastDay | undefined;
  lastDateHeld(): CalendarDay | undefined;
  spanning(from: CalendarDay, to: CalendarDay): ForecastSpan;
  narrowedTo(from: CalendarDay, to: CalendarDay): ForecastDays;
  inDateOrder(): Iterable<ForecastDay>;
}

export interface ForecastSpan {
  readonly daysReached: number;
  readonly datesHeld: readonly CalendarDay[];
  readonly rainfallMm: number;
  /** The mean over the days that publish one. Null when none does, so a missing figure is never read as a still day. */
  readonly meanEvapotranspirationMm: number | null;
}

export interface SensorRainDay {
  readonly date: CalendarDay;
  readonly precipitation_mm: number;
  readonly coverage: number;
}

export type ForecastReading = Omit<Forecast, 'days'> & { readonly days: ForecastDays };

function nextDate(date: CalendarDay): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(date), 1));
}

/**
 * Indexes forecast rows by date. A day with an incomplete reading is left out, so rows can skip a
 * date and a row's position is never a calendar fact. A span's mean evaporation is over the days
 * that publish one, and null when none does, so a missing figure is never read as a still day.
 */
export function forecastDays(rows: readonly ForecastDay[]): ForecastDays {
  const byDate = new Map<CalendarDay, ForecastDay>();
  for (const row of [...rows].sort((left, right) => left.date.localeCompare(right.date))) {
    if (!byDate.has(row.date)) byDate.set(row.date, row);
  }
  const ordered = [...byDate.values()];

  const days: ForecastDays = {
    on: (date) => byDate.get(date),
    dayAfter: (date) => byDate.get(nextDate(date)),
    lastDateHeld: () => ordered.at(-1)?.date,
    narrowedTo: (from, to) =>
      forecastDays(ordered.filter((row) => row.date >= from && row.date <= to)),
    inDateOrder: () => ordered,
    spanning: (from, to) => {
      const inside = ordered.filter((row) => row.date >= from && row.date <= to);
      const furthest = inside.at(-1)?.date;
      const evaporated = inside.flatMap((row) =>
        row.reference_evapotranspiration_mm === null ? [] : [row.reference_evapotranspiration_mm],
      );
      return {
        daysReached:
          furthest === undefined
            ? 0
            : differenceInDays(parseIsoDate(from), parseIsoDate(furthest)) + 1,
        datesHeld: inside.map((row) => row.date),
        rainfallMm: inside.reduce((total, row) => total + row.precipitation_mm, 0),
        meanEvapotranspirationMm:
          evaporated.length === 0
            ? null
            : evaporated.reduce((total, mm) => total + mm, 0) / evaporated.length,
      };
    },
  };
  return days;
}

export function readForecast(forecast: Forecast): ForecastReading {
  const { days, ...rest } = forecast;
  return { ...rest, days: forecastDays(days) };
}

export function rainBefore(forecast: ForecastReading, day: CalendarDay, daysBack: number): number {
  const from = formatIsoDate(addDays(parseIsoDate(day), -daysBack));
  return forecast.recent_rain
    .filter((row) => row.date >= from && row.date < day)
    .reduce((total, row) => total + row.precipitation_mm, 0);
}

/**
 * Gives the rain on the days before a day: what the source measured, and the forecast's own figure
 * for a day it did not measure. A day the source left out is absent, never zero.
 */
export function recentRainAsOf(forecast: ForecastReading, day: CalendarDay): RecentRainDay[] {
  const from = formatIsoDate(addDays(parseIsoDate(day), -RECENT_RAIN_DAYS));
  const within = (row: { readonly date: CalendarDay }): boolean =>
    row.date >= from && row.date < day;
  const measured = forecast.recent_rain.filter(within);
  const held = new Set(measured.map((row) => row.date));
  const predicted = [...forecast.days.inDateOrder()]
    .filter((row) => within(row) && !held.has(row.date))
    .map((row) => ({ date: row.date, precipitation_mm: row.precipitation_mm }));
  return [...measured, ...predicted];
}

function betterSensorDay(day: SensorRainDay, held: SensorRainDay): boolean {
  if (day.coverage !== held.coverage) return day.coverage > held.coverage;
  return day.precipitation_mm > held.precipitation_mm;
}

export function bestSensorRainDays(days: readonly SensorRainDay[]): readonly SensorRainDay[] {
  const best = new Map<CalendarDay, SensorRainDay>();
  for (const day of days) {
    const held = best.get(day.date);
    if (held === undefined || betterSensorDay(day, held)) best.set(day.date, day);
  }
  return [...best.values()].sort((left, right) => left.date.localeCompare(right.date));
}

/**
 * Keeps the sensor days that report enough of the garden's local day to count. A day under the
 * floor is absent, and the forecast's rain stands for it.
 */
export function wholeSensorDays(days: readonly SensorRainDay[]): readonly SensorRainDay[] {
  return days.filter(
    (day) =>
      day.coverage >= SENSOR_DAY_COVERAGE_FLOOR &&
      Number.isFinite(day.precipitation_mm) &&
      day.precipitation_mm >= 0,
  );
}

export function withSensorDays(
  forecast: ForecastReading,
  days: readonly SensorRainDay[],
): ForecastReading {
  const whole = wholeSensorDays(days);
  const measured = new Map<CalendarDay, RecentRainDay>(
    forecast.recent_rain.map((row) => [row.date, row]),
  );
  for (const day of whole) {
    measured.set(day.date, { date: day.date, precipitation_mm: day.precipitation_mm });
  }
  const recent_rain = [...measured.values()].sort((left, right) =>
    left.date.localeCompare(right.date),
  );
  return { ...forecast, recent_rain };
}
