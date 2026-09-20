import type { CalendarDay } from '@trellis/domain';
import type { Season } from '../model/season';

function nextDayBy(
  season: Season,
  after: CalendarDay,
  keyOf: (candidate: Season['days'][number]['released'][number]) => string | null,
): ReadonlyMap<string, CalendarDay> {
  const soonest = new Map<string, CalendarDay>();
  for (const day of season.days) {
    if (day.date <= after) continue;
    for (const candidate of day.released) {
      const key = keyOf(candidate);
      if (key !== null && !soonest.has(key)) soonest.set(key, day.date);
    }
  }
  return soonest;
}

export function nextDayBySpace(
  season: Season,
  after: CalendarDay,
): ReadonlyMap<string, CalendarDay> {
  return nextDayBy(season, after, (candidate) => candidate.garden_space_id);
}

export function nextDayByPlanting(
  season: Season,
  after: CalendarDay,
): ReadonlyMap<string, CalendarDay> {
  return nextDayBy(season, after, (candidate) => candidate.planting_id);
}
