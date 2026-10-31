import type { CalendarDay } from './brands.js';
import { RECENT_RAIN_DAYS } from './constants.js';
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
}

export type ForecastReading = Omit<Forecast, 'days'> & { readonly days: ForecastDays };

function nextDate(date: CalendarDay): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(date), 1));
}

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
      return {
        daysReached:
          furthest === undefined
            ? 0
            : differenceInDays(parseIsoDate(from), parseIsoDate(furthest)) + 1,
        datesHeld: inside.map((row) => row.date),
        rainfallMm: inside.reduce((total, row) => total + row.precipitation_mm, 0),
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
