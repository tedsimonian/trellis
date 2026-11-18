import {
  addDays,
  type CalendarDay,
  FORECAST_HORIZON_DAYS,
  type ForecastReading,
  formatIsoDate,
  parseIsoDate,
} from '@trellis/domain';

import type { ForecastReach } from '../context.js';

export interface ForecastOnADay {
  readonly forecast: ForecastReading;
  readonly reach: ForecastReach;
}

function reachOn(forecast: ForecastReading, date: CalendarDay): ForecastReach {
  const lastRow = forecast.days.lastDateHeld();
  return lastRow !== undefined && date <= lastRow ? 'reaches_today' : 'stops_short_of_today';
}

function lastDayRead(forecast: ForecastReading, date: CalendarDay): CalendarDay {
  if (forecast.days.on(date) === undefined) return date;
  return formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
}

/**
 * Gives the forecast as it reads on a day, cut to `FORECAST_HORIZON_DAYS`: the source answers
 * sixteen days, but past about a week the spread stops growing and the extra days are climatology
 * rather than this year's weather. A day can be missing from the forecast, so the horizon is a span
 * of days and never a count of rows, and a day the forecast holds no row for reads no days at all.
 */
export function forecastOnADay(forecast: ForecastReading, date: CalendarDay): ForecastOnADay {
  return {
    forecast: { ...forecast, days: forecast.days.narrowedTo(date, lastDayRead(forecast, date)) },
    reach: reachOn(forecast, date),
  };
}
