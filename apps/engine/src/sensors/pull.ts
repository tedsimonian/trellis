import { RECENT_RAIN_DAYS, SENSOR_DAY_COVERAGE_FLOOR, type CalendarDay } from '@trellis/domain';

import { calendarDayIn, localTimestampIn, zonedDayBounds } from '../timezone.js';
import type { DayWindow } from './rain-days.js';

export interface PastDay {
  readonly date: CalendarDay;
  readonly window: DayWindow;
}

// Today's own rain is not whole yet, so only the days before it are asked for.
export function pastDaysBefore(timeZone: string, at: Date): readonly PastDay[] {
  const days: PastDay[] = [];
  let opening = zonedDayBounds(timeZone, at).start;
  for (let back = 0; back < RECENT_RAIN_DAYS; back += 1) {
    const bounds = zonedDayBounds(timeZone, new Date(opening.getTime() - 1));
    days.push({ date: calendarDayIn(timeZone, bounds.start), window: bounds });
    opening = bounds.start;
  }
  return days;
}

export function daysStillWanted(
  days: readonly PastDay[],
  held: readonly { readonly local_date: CalendarDay; readonly coverage: number }[],
): readonly PastDay[] {
  const whole = new Set(
    held.filter((row) => row.coverage >= SENSOR_DAY_COVERAGE_FLOOR).map((row) => row.local_date),
  );
  return days.filter((day) => !whole.has(day.date));
}

export function requestWindow(timeZone: string, window: DayWindow): { from: string; to: string } {
  return {
    from: localTimestampIn(timeZone, window.start),
    to: localTimestampIn(timeZone, window.end),
  };
}
