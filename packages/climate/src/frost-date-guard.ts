import {
  growingSeasonLength,
  MAX_DAY_OF_YEAR,
  type ClimateCell,
  type FrostDateSpread,
} from '@trellis/domain';

import { halfZoneIndex } from './zone.js';

const TRUSTED_HARDINESS_GAP_HALF_ZONES = 1;

export const UNTRUSTED_TERRAIN_MARGIN_DAYS = 34;

export function hardinessGapHalfZones(cell: ClimateCell): number | null {
  if (cell.zone_source === 'derived' || cell.derived_hardiness_zone === undefined) return null;
  const official = halfZoneIndex(cell.hardiness_zone);
  const derived = halfZoneIndex(cell.derived_hardiness_zone);
  if (official === null || derived === null) return null;
  return Math.abs(official - derived);
}

/**
 * Says whether the derived and the published hardiness differ by more than a half-zone, the
 * finest step the USDA map makes. A 9 km reanalysis grid cannot reproduce the night cooling of
 * high, dry, calm ground, and that gap is where its frost dates were measured to be wrong.
 */
export function frostDatesAreUntrustworthy(cell: ClimateCell): boolean {
  const gap = hardinessGapHalfZones(cell);
  return gap !== null && gap > TRUSTED_HARDINESS_GAP_HALF_ZONES;
}

const UNTRUSTED_TERRAIN_WARNING = [
  'Frost dates here are less certain than usual.',
  'The weather records for this area do not agree with each other, which happens in hilly ground',
  'and in built-up places, where cold settles unevenly and a nearby record misses it.',
  `So planting is held back ${String(UNTRUSTED_TERRAIN_MARGIN_DAYS)} days`,
  `and the end of the season brought forward ${String(UNTRUSTED_TERRAIN_MARGIN_DAYS)} days,`,
  'to stay on the safe side.',
].join(' ');

export interface GuardedClimate {
  readonly cell: ClimateCell;
  readonly warning: string | null;
}

function shiftSpread(spread: FrostDateSpread, days: number): FrostDateSpread {
  const shift = (day: number): number => Math.min(MAX_DAY_OF_YEAR, Math.max(1, day + days));
  return {
    p10_day_of_year: shift(spread.p10_day_of_year),
    p50_day_of_year: shift(spread.p50_day_of_year),
    p90_day_of_year: shift(spread.p90_day_of_year),
  };
}

/**
 * Pulls both whole frost-date spreads in by the terrain margin where the frost dates are untrustworthy.
 * It runs on every read, so never store what it returns: a stored cell would be pulled in twice.
 */
export function guardFrostDates(cell: ClimateCell): GuardedClimate {
  if (!frostDatesAreUntrustworthy(cell)) return { cell, warning: null };

  const lastSpringFrost = shiftSpread(cell.last_spring_frost, UNTRUSTED_TERRAIN_MARGIN_DAYS);
  const firstAutumnFrost = shiftSpread(cell.first_autumn_frost, -UNTRUSTED_TERRAIN_MARGIN_DAYS);
  return {
    cell: {
      ...cell,
      last_spring_frost: lastSpringFrost,
      first_autumn_frost: firstAutumnFrost,
      growing_season_days: growingSeasonLength(
        lastSpringFrost.p50_day_of_year,
        firstAutumnFrost.p50_day_of_year,
      ),
      source_note:
        `${cell.source_note} Frost dates pulled in by ${String(UNTRUSTED_TERRAIN_MARGIN_DAYS)} ` +
        'days at each end: the derived and official hardiness figures disagree by more than a ' +
        'half-zone, which is where the dates were measured to be wrong.',
    },
    warning: UNTRUSTED_TERRAIN_WARNING,
  };
}
