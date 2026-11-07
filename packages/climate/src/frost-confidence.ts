import { MAX_DAY_OF_YEAR, type ClimateCell, type FrostDateBand } from '@trellis/domain';

import { halfZoneIndex } from './zone.js';

// A roughly 9 km reanalysis grid cannot reproduce nocturnal radiative cooling in high, dry, calm terrain.

// How far the derived hardiness may disagree with the published one, and the margin that follows: decisions/0005.
/** One half-zone, 5 F, is the finest distinction the published USDA map makes, so the gap must exceed it to fire. */
const TRUSTED_HARDINESS_GAP_HALF_ZONES = 1;

export const UNTRUSTED_TERRAIN_MARGIN_DAYS = 34;

export function hardinessGapHalfZones(cell: ClimateCell): number | null {
  if (cell.zone_source === 'derived' || cell.derived_hardiness_zone === undefined) return null;
  const official = halfZoneIndex(cell.hardiness_zone);
  const derived = halfZoneIndex(cell.derived_hardiness_zone);
  if (official === null || derived === null) return null;
  return Math.abs(official - derived);
}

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

function shiftBand(band: FrostDateBand, days: number): FrostDateBand {
  const shift = (day: number): number => Math.min(MAX_DAY_OF_YEAR, Math.max(1, day + days));
  return {
    p10_day_of_year: shift(band.p10_day_of_year),
    p50_day_of_year: shift(band.p50_day_of_year),
    p90_day_of_year: shift(band.p90_day_of_year),
  };
}

export function guardFrostDates(cell: ClimateCell): GuardedClimate {
  if (!frostDatesAreUntrustworthy(cell)) return { cell, warning: null };

  const lastSpringFrost = shiftBand(cell.last_spring_frost, UNTRUSTED_TERRAIN_MARGIN_DAYS);
  const firstAutumnFrost = shiftBand(cell.first_autumn_frost, -UNTRUSTED_TERRAIN_MARGIN_DAYS);
  return {
    cell: {
      ...cell,
      last_spring_frost: lastSpringFrost,
      first_autumn_frost: firstAutumnFrost,
      growing_season_days: Math.max(
        1,
        firstAutumnFrost.p50_day_of_year - lastSpringFrost.p50_day_of_year,
      ),
      source_note:
        `${cell.source_note} Frost dates pulled in by ${String(UNTRUSTED_TERRAIN_MARGIN_DAYS)} ` +
        'days at each end: the derived and official hardiness figures disagree by more than a ' +
        'half-zone, which is where the dates were measured to be wrong. See decisions/0005.',
    },
    warning: UNTRUSTED_TERRAIN_WARNING,
  };
}
