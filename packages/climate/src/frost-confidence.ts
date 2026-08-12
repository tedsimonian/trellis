import { MAX_DAY_OF_YEAR, type ClimateCell, type FrostDateBand } from '@trellis/domain';

import { halfZoneIndex } from './zone.js';

/**
 * The terrain guard: whether a cell's frost dates can be trusted, and what to
 * do when they cannot.
 *
 * A climate cell is derived from a roughly 9 km reanalysis grid, and that grid
 * cannot reproduce nocturnal radiative cooling in high, dry, calm terrain. At
 * Flagstaff, 2135 m, its nights run 5.12 C warmer than the station and every
 * frost date it produces is wrong in the direction that kills plants: the last
 * spring frost 34 days early, the first autumn frost 26 days late against the
 * published ground-frost normal, and the season 52 days too long. The five
 * lowland locations tested are all correct. `docs/climate-validation.md` is the
 * whole comparison, with the sources and the retrieval dates.
 *
 * The cause is physical rather than a defect in the arithmetic, so nothing here
 * corrects the derivation. This module does the two things that can honestly be
 * done instead: it detects the locations where the dates are untrustworthy, and
 * it moves the planting window away from them at both ends.
 */

/**
 * How far the derived hardiness figure may sit from the official map before the
 * cell's frost dates stop being trustworthy, in half-zones.
 *
 * One half-zone, which is 5 F and the finest distinction the published map
 * itself makes. The figure comes from the validation set rather than from
 * judgement: across seven locations, every one whose derived hardiness landed
 * within one half-zone of the official map also had frost dates inside
 * tolerance, and the one that missed by two half-zones had frost dates 34 days
 * out. So the gap has to *exceed* one half-zone to fire, which leaves Denver
 * and Phoenix, both exactly one half-zone cold because the grid cannot see a
 * city, on the trusted side where the measured dates put them.
 */
const TRUSTED_HARDINESS_GAP_HALF_ZONES = 1;

/**
 * How far the planting window is pulled in at each end where the frost dates
 * are untrustworthy, in days.
 *
 * Thirty-four days, which is the largest single-ended error measured at the one
 * location where the detector fires: Flagstaff's derived last spring frost sits
 * 34 days before the published normal. The same figure is used at both ends
 * rather than the smaller 26 day autumn error, because a single mountain
 * station is no basis for claiming the two ends fail by different amounts, and
 * because the direction of the remaining error decides which mistake a gardener
 * makes. At Flagstaff it leaves the spring date on the published normal exactly
 * and the autumn date 8 days before it, so the guarded season is 99 days
 * against a published 115: short, which costs some season, rather than long,
 * which costs the plants.
 */
const UNTRUSTED_TERRAIN_MARGIN_DAYS = 34;

/**
 * How far apart the two hardiness figures on a cell are, in half-zones.
 *
 * @param cell - The derived cell, which carries both figures.
 * @returns The gap, or null when there is nothing to compare: no official map
 *          covers the coordinate, or one of the two labels is not one the map
 *          defines.
 */
export function hardinessGapHalfZones(cell: ClimateCell): number | null {
  if (cell.zone_source === 'derived' || cell.derived_hardiness_zone === undefined) return null;
  const official = halfZoneIndex(cell.hardiness_zone);
  const derived = halfZoneIndex(cell.derived_hardiness_zone);
  if (official === null || derived === null) return null;
  return Math.abs(official - derived);
}

/**
 * Whether this cell's frost dates are untrustworthy: the detector.
 *
 * The cell already carries the only evidence available at derivation time. Its
 * derived hardiness comes from the same temperature series the frost dates come
 * from, and its official hardiness comes from a map built on station data, so
 * the two disagreeing is the grid admitting it cannot see this place. That is a
 * proxy and not a measurement of the frost error itself, which is why it is
 * calibrated on the validation set rather than reasoned from.
 *
 * It says nothing where there is no official figure to compare against, so a
 * mountain garden outside the published maps gets no warning. Closing that gap
 * needs a second independent estimate of the same place, not a smaller
 * threshold here.
 *
 * @param cell - The derived cell.
 * @returns True when the two hardiness figures disagree by more than a
 *          half-zone, which is where the frost dates were measured to be wrong.
 */
export function frostDatesAreUntrustworthy(cell: ClimateCell): boolean {
  const gap = hardinessGapHalfZones(cell);
  return gap !== null && gap > TRUSTED_HARDINESS_GAP_HALF_ZONES;
}

/**
 * What the gardener is told where the dates are untrustworthy.
 *
 * Plain language on purpose. It says the dates are less certain, gives the
 * reason in terms of the place rather than of the method, and states what the
 * product did about it, because a warning that does not say what changed leaves
 * the gardener nothing to act on. Nothing here mentions a zone, a grid or a
 * percentile: the gardener did not ask for a lesson in reanalysis, and the
 * decision that matters to them is when to plant.
 */
const UNTRUSTED_TERRAIN_WARNING = [
  'Frost dates here are less certain than usual.',
  'The weather records for this area do not agree with each other, which happens in hilly ground',
  'and in built-up places, where cold settles unevenly and a nearby record misses it.',
  `So planting is held back ${String(UNTRUSTED_TERRAIN_MARGIN_DAYS)} days`,
  `and the end of the season brought forward ${String(UNTRUSTED_TERRAIN_MARGIN_DAYS)} days,`,
  'to stay on the safe side.',
].join(' ');

/** A cell the product may plan against, with whatever the gardener has to be told. */
export interface GuardedClimate {
  /**
   * The cell to plan against. The same cell where the dates are trustworthy,
   * and one with the planting window pulled in at both ends where they are not.
   */
  readonly cell: ClimateCell;
  /** What to show the gardener, or null when the dates need no warning. */
  readonly warning: string | null;
}

/** Moves a whole frost band, keeping it inside the day-of-year scale. */
function shiftBand(band: FrostDateBand, days: number): FrostDateBand {
  const shift = (day: number): number => Math.min(MAX_DAY_OF_YEAR, Math.max(1, day + days));
  return {
    p10_day_of_year: shift(band.p10_day_of_year),
    p50_day_of_year: shift(band.p50_day_of_year),
    p90_day_of_year: shift(band.p90_day_of_year),
  };
}

/**
 * The cell the product plans against, with the terrain guard applied.
 *
 * Applied where a cell is read rather than where it is derived, deliberately.
 * `data/climate` records what the archive measured, and a stored file that
 * silently held a safety margin instead would make the comparison in
 * `docs/climate-validation.md` impossible to repeat. So the margin lives here,
 * on the way to the engine, and the file on disk stays a measurement.
 *
 * The whole band moves, not only the median, because the engine anchors a
 * tender crop on the ninetieth percentile of the spring band and that anchor
 * has to move with the rest of it.
 *
 * @param cell - The derived cell, as read from `data/climate`.
 * @returns The cell to plan against, and the warning to show, if any. Never
 *          write the returned cell back to `data/climate`.
 */
export function guardFrostDates(cell: ClimateCell): GuardedClimate {
  if (!frostDatesAreUntrustworthy(cell)) return { cell, warning: null };

  const lastSpringFrost = shiftBand(cell.last_spring_frost, UNTRUSTED_TERRAIN_MARGIN_DAYS);
  const firstAutumnFrost = shiftBand(cell.first_autumn_frost, -UNTRUSTED_TERRAIN_MARGIN_DAYS);
  return {
    cell: {
      ...cell,
      last_spring_frost: lastSpringFrost,
      first_autumn_frost: firstAutumnFrost,
      // A margin wide enough to swallow the season leaves nothing to plan, and
      // the schema has no way to say so: one day is its floor. The warning is
      // what the gardener reads in that case, not the number.
      growing_season_days: Math.max(
        1,
        firstAutumnFrost.p50_day_of_year - lastSpringFrost.p50_day_of_year,
      ),
      source_note:
        `${cell.source_note} Frost dates pulled in by ${String(UNTRUSTED_TERRAIN_MARGIN_DAYS)} ` +
        'days at each end: the derived and official hardiness figures disagree by more than a ' +
        'half-zone, which is where the dates were measured to be wrong. See docs/climate-validation.md.',
    },
    warning: UNTRUSTED_TERRAIN_WARNING,
  };
}
