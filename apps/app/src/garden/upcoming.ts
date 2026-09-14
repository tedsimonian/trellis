import type { Season } from '../day/season';

function nextDayBy(
  season: Season,
  after: string,
  keyOf: (candidate: Season['days'][number]['released'][number]) => string | null,
): ReadonlyMap<string, string> {
  const soonest = new Map<string, string>();
  for (const day of season.days) {
    if (day.date <= after) continue;
    for (const candidate of day.released) {
      const key = keyOf(candidate);
      if (key !== null && !soonest.has(key)) soonest.set(key, day.date);
    }
  }
  return soonest;
}

export function nextDayBySpace(season: Season, after: string): ReadonlyMap<string, string> {
  return nextDayBy(season, after, (candidate) => candidate.garden_space_id);
}

export function nextDayByPlanting(season: Season, after: string): ReadonlyMap<string, string> {
  return nextDayBy(season, after, (candidate) => candidate.planting_id);
}
