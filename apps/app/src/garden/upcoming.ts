import type { Season } from '../day/season';

/**
 * When each part of the garden will next want something.
 *
 * The garden index and a plant's own row inside a space both say "next" on a
 * row that is asking for nothing today, and neither could get that answer from
 * today's jobs: a row with nothing open today has no task to read a date off.
 * So it is read out of the season ahead instead, which is the same list the day
 * itself is built from.
 *
 * That line is what makes "growing quietly" a statement rather than an absence.
 * A row that said only "nothing" would leave a gardener wondering whether the
 * product had forgotten the space; a row that says when it will next speak up is
 * the product showing its work.
 */

/**
 * The soonest day after a given one that the season releases anything, per key.
 *
 * The days are already in order, so the first hit for a key is the soonest and
 * nothing has to be compared.
 *
 * @param season - The seeded season.
 * @param after - The day being looked at, in `YYYY-MM-DD` form. Excluded.
 * @param keyOf - What to file each released candidate under.
 * @returns One date per key that has anything ahead of it.
 */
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

/**
 * When each space will next want something.
 *
 * @param season - The seeded season.
 * @param after - The day being looked at. Excluded.
 * @returns One date per space that has anything ahead of it.
 */
export function nextDayBySpace(season: Season, after: string): ReadonlyMap<string, string> {
  return nextDayBy(season, after, (candidate) => candidate.garden_space_id);
}

/**
 * When each planting will next want something.
 *
 * Keyed by planting rather than by container because that is what a candidate
 * carries, which is the grain its one reader asks at: a plant's own row in a
 * space looks its own planting up and draws the date on that row.
 *
 * @param season - The seeded season.
 * @param after - The day being looked at. Excluded.
 * @returns One date per planting that has anything ahead of it.
 */
export function nextDayByPlanting(season: Season, after: string): ReadonlyMap<string, string> {
  return nextDayBy(season, after, (candidate) => candidate.planting_id);
}
