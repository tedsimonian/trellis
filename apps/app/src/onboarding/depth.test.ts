import type { CropRecord } from '@trellis/crop-schema/pure';
import { defaultUnitPreferences, type ClimateCell, type UnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { depthBands, figureOf } from './bands';
import { DEPTH_ROUNDING_CM, depthSuffices } from './depth';
import { lengthIn } from './read-back';
import { struggleFor, type SpaceFacts } from './shortlist';

/**
 * A bed that is the depth a crop asked for is not shallow, in either system.
 *
 * The walkthrough of 20 August 2026 found a Minneapolis gardener told "it wants
 * 12 in of soil and this one is 12 in". Both figures were true and the sentence
 * argued with itself, because the comparison was made on two metricised
 * twelve-inch figures that disagreed in the third significant digit.
 *
 * So the cases here are the ones the acceptance asks for: exactly equal, one
 * unit short, and comfortably deep, in both unit systems, over the real curated
 * catalogue rather than an invented record.
 */

const IMPERIAL: UnitPreferences = defaultUnitPreferences('US');
const METRIC: UnitPreferences = defaultUnitPreferences('DE');

/** One curated record by slug, so a catalogue that lost it fails loudly. */
function recordFor(slug: string): CropRecord {
  const crop = CROP_CATALOGUE[slug];
  if (crop === undefined) throw new Error(`No curated record for ${slug}.`);
  return crop;
}

/**
 * Twelve inches, held as 30.5 centimetres, which is the depth the walkthrough
 * named.
 *
 * The walkthrough's own crop was sweet pepper and it is no longer the vehicle.
 * Its record marks `sowing.hardening_off_days` low, so an outdoor space now
 * refuses it one row above the container: the product cannot carry it from the
 * tray into the ground, which no bed can fix. Aubergine states the same depth
 * to the same figure and reaches the ground, so every sentence below is the one
 * the walkthrough read.
 */
const AUBERGINE = recordFor('aubergine');

/** Six inches, held as 15.2, which is what the metric 10 to 20 cm band lands on. */
const LETTUCE = recordFor('lettuce');

/** Millimetres in one inch, for stating a bed at a whole inch. */
const MM_PER_INCH = 25.4;

/** A bed that many inches deep, in the centimetres a container is held in. */
function inchesDeep(inches: number): number {
  return (inches * MM_PER_INCH) / 10;
}

/**
 * A cell nothing is narrowed out by, so the only refusal left is the depth.
 *
 * Three hundred days of season from the first of March, which is the shape
 * `shortlist.test.ts` uses for the same reason: a crop struggled out by the
 * calendar would never reach the container check at all.
 */
const LONG_SEASON: ClimateCell = {
  cell_key: 'test,depth',
  latitude: 45,
  longitude: -93,
  hardiness_zone: '5a',
  zone_source: 'derived',
  mean_annual_extreme_min_c: -28.8,
  last_spring_frost: { p10_day_of_year: 55, p50_day_of_year: 60, p90_day_of_year: 65 },
  first_autumn_frost: { p10_day_of_year: 355, p50_day_of_year: 360, p90_day_of_year: 365 },
  growing_season_days: 300,
  soil_temp_10c_day_of_year: 60,
  source_note: 'Inline test fixture.',
  computed_at: '2026-08-13T00:00:00.000Z',
};

/** A sunny outdoor raised bed of a stated depth, early enough in the year. */
function bedOf(depthCm: number): SpaceFacts {
  return {
    exposure: 'outdoor',
    containers: [{ kind: 'raised_bed', depthCm }],
    sunHours: 8,
    climate: LONG_SEASON,
    today: new Date('2027-01-02T00:00:00.000Z'),
  };
}

/** What the shortlist says about one crop in a bed that deep, in one system. */
function refusalFor(crop: CropRecord, depthCm: number, units: UnitPreferences) {
  return struggleFor(crop, bedOf(depthCm), (centimetres) => lengthIn(centimetres, units), 'a bed');
}

/** The rounding this comparison carried while twelve inches was the deepest boundary. */
const HALF_A_CENTIMETRE = 0.5;

/** One band of a table by position, so a table that changed shape fails loudly. */
function bandAt(system: 'metric' | 'imperial', index: number) {
  const band = depthBands(system)[index];
  if (band === undefined) throw new Error(`No ${system} depth band at ${String(index)}.`);
  return band;
}

/** The deepest band a gardener can answer with, which is the open one. */
function deepestBandOf(system: 'metric' | 'imperial') {
  return bandAt(system, depthBands(system).length - 1);
}

/** The depth refusal for one crop in a bed that deep, or null where there is none. */
function depthRefusalFor(crop: CropRecord, depthCm: number, units: UnitPreferences): string | null {
  const struggle = refusalFor(crop, depthCm, units);
  return struggle?.kind === 'not_deep_enough' ? struggle.reason : null;
}

describe('a bed of exactly the wanted depth', () => {
  it('is not refused, in either unit system', () => {
    const wants = AUBERGINE.suitability.container_depth_min_cm;
    expect(wants).toBe(30.5);
    expect(depthRefusalFor(AUBERGINE, 30.5, IMPERIAL)).toBeNull();
    expect(depthRefusalFor(AUBERGINE, 30.5, METRIC)).toBeNull();
  });

  it('is not refused when the two figures are the same twelve inches written twice', () => {
    // The walkthrough's own bed: twelve inches, which the imperial depth band
    // states exactly and the metric one states as thirty centimetres. The crop
    // wants the same twelve inches, held as 30.5 by the record's own rounding.
    expect(depthRefusalFor(AUBERGINE, inchesDeep(12), IMPERIAL)).toBeNull();
    expect(depthRefusalFor(AUBERGINE, 30, METRIC)).toBeNull();
  });

  it('is not refused where the metric band rounds six inches down to fifteen', () => {
    expect(LETTUCE.suitability.container_depth_min_cm).toBe(15.2);
    expect(depthRefusalFor(LETTUCE, 15, METRIC)).toBeNull();
    expect(depthRefusalFor(LETTUCE, inchesDeep(6), IMPERIAL)).toBeNull();
  });
});

describe('a bed one unit short', () => {
  it('still refuses, and the two figures differ', () => {
    const imperial = depthRefusalFor(AUBERGINE, inchesDeep(11), IMPERIAL);
    expect(imperial).toBe('Not deep enough. It wants 12 in of soil and this one is 11 in.');

    // A whole centimetre rather than half of one, because the metric table now
    // restates twenty-four inches as sixty and that is the widest rounding the
    // comparison has to carry. A bed of 29.5 is inside it and is not refused.
    const metric = depthRefusalFor(AUBERGINE, 29, METRIC);
    expect(metric).toBe('Not deep enough. It wants 31 cm of soil and this one is 29 cm.');
    expect(depthRefusalFor(AUBERGINE, 29.5, METRIC)).toBeNull();
  });

  it('still refuses a bed that is genuinely half the depth', () => {
    expect(depthRefusalFor(AUBERGINE, inchesDeep(6), IMPERIAL)).toBe(
      'Not deep enough. It wants 12 in of soil and this one is 6 in.',
    );
    expect(depthRefusalFor(AUBERGINE, 15, METRIC)).toBe(
      'Not deep enough. It wants 31 cm of soil and this one is 15 cm.',
    );
  });
});

describe('a comfortably deep bed', () => {
  it('refuses nothing on depth, in either unit system', () => {
    expect(depthRefusalFor(AUBERGINE, 60, IMPERIAL)).toBeNull();
    expect(depthRefusalFor(AUBERGINE, 60, METRIC)).toBeNull();
    expect(depthRefusalFor(LETTUCE, 60, IMPERIAL)).toBeNull();
    expect(depthRefusalFor(LETTUCE, 60, METRIC)).toBeNull();
  });
});

describe('a refusal that stands', () => {
  it('states the requirement once where both figures would read the same', () => {
    // Over a centimetre short, so the refusal is real, and still written "12 in"
    // on both sides because a container depth is stated to the whole inch.
    const reason = depthRefusalFor(AUBERGINE, 29.4, IMPERIAL);
    expect(reason).toBe(
      'Not deep enough. It wants 12 in of soil, and this one is just short of that.',
    );
    expect(reason?.match(/12 in/gu)).toHaveLength(1);
  });

  it('never states two figures that read the same, for any answer onboarding can give', () => {
    const systems = [
      { units: IMPERIAL, bands: depthBands('imperial') },
      { units: METRIC, bands: depthBands('metric') },
    ];
    const seen: string[] = [];
    for (const { units, bands } of systems) {
      for (const band of bands) {
        for (const crop of Object.values(CROP_CATALOGUE)) {
          const reason = depthRefusalFor(crop, figureOf(band), units);
          if (reason === null) continue;
          seen.push(reason);
          expect(reason).not.toMatch(/wants (.+) of soil and this one is \1\./u);
        }
      }
    }
    expect(seen.length).toBeGreaterThan(0);
  });
});

describe('the deepest bed a gardener can now describe', () => {
  it('grows the two crops that want twenty-four inches, in either unit system', () => {
    // The catalogue's deepest rooting crops. The onboarding depth table stopped
    // at twelve inches until 21 August 2026, so neither was reachable from any
    // answer a gardener could give.
    for (const slug of ['cantaloupe', 'watermelon']) {
      const crop = recordFor(slug);
      expect(crop.suitability.container_depth_min_cm).toBe(61);
      expect(depthRefusalFor(crop, figureOf(deepestBandOf('imperial')), IMPERIAL)).toBeNull();
      expect(depthRefusalFor(crop, figureOf(deepestBandOf('metric')), METRIC)).toBeNull();
    }
  });

  it('still refuses them in the band below, which is the honest answer there', () => {
    // Twelve to twenty-four inches is planned at eighteen, and eighteen inches
    // of soil is not the two feet either crop asked for.
    const twelveToTwentyFour = figureOf(bandAt('imperial', 3));
    expect(depthRefusalFor(recordFor('cantaloupe'), twelveToTwentyFour, IMPERIAL)).toBe(
      'Not deep enough. It wants 24 in of soil and this one is 18 in.',
    );
  });
});

describe('widening the rounding', () => {
  it('changes exactly one comparison across every band figure and every crop', () => {
    // The claim `depth.ts` makes for the new figure, held here rather than
    // asserted in a comment. The one comparison it moves is the metric deepest
    // band against a crop that wants 61 cm.
    const moved: string[] = [];
    for (const system of ['metric', 'imperial'] as const) {
      for (const band of depthBands(system)) {
        const depthCm = figureOf(band);
        for (const [slug, crop] of Object.entries(CROP_CATALOGUE)) {
          const wants = crop.suitability.container_depth_min_cm;
          if (wants === undefined) continue;
          if (depthSuffices(wants, depthCm) === depthCm >= wants - HALF_A_CENTIMETRE) continue;
          moved.push(`${system} ${band.id} ${slug}`);
        }
      }
    }
    expect(moved).toEqual(['metric over-60cm cantaloupe', 'metric over-60cm watermelon']);
  });
});

describe('the predicate itself', () => {
  it('passes an exact match and a shortfall inside the rounding, and nothing beyond it', () => {
    expect(depthSuffices(30.5, 30.5)).toBe(true);
    expect(depthSuffices(30.5, 30.5 - DEPTH_ROUNDING_CM)).toBe(true);
    expect(depthSuffices(30.5, 30.5 - DEPTH_ROUNDING_CM - 0.1)).toBe(false);
  });

  it('gates nothing where the record states no minimum', () => {
    expect(depthSuffices(undefined, 1)).toBe(true);
  });
});
