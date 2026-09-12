import { defaultUnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { SUN_BOUNDARY, sunHoursFrom } from './answers';
import {
  bandById,
  bandLabel,
  bandNamed,
  bedVolumeLitres,
  depthBands,
  figureOf,
  lengthBands,
  middleOf,
  type Band,
} from './bands';
import type { Measurement } from '@trellis/domain';
import { BAND_JOINER, DEEPER_THAN, LONGER_THAN, UNDER } from './copy';
import { depthSuffices } from '@trellis/task-engine';

/**
 * The banded answers, and the figure behind each one.
 *
 * The two things worth holding here are the two the card states as rules: a
 * band is taken at its middle, and the two unit tables are chosen rather than
 * converted. Both are easy to break by tidying, and neither shows up as a type
 * error when it is.
 */

const METRIC = defaultUnitPreferences('DE');
const IMPERIAL = defaultUnitPreferences('US');

/** Millimetres in an inch, exactly, for reading a boundary in the unit a band is held in. */
const MM_PER_INCH = 25.4;

/** Inches in a foot. */
const INCHES_PER_FOOT = 12;

/** Centimetres in a metre. */
const CM_PER_M = 100;

/** Millimetres in a centimetre. */
const MM_PER_CM = 10;

/** The bottom of the sun table's bottom band, because a day cannot give less sun than none. */
const NO_SUN_AT_ALL = 0;

/**
 * A boundary in centimetres, worked out here rather than imported.
 *
 * The module's own converter is private, and a sweep that read the boundary
 * through the same arithmetic it is checking would pass whatever that
 * arithmetic did.
 */
function centimetresOf(measurement: Measurement): number {
  if (measurement.unit === 'm') return measurement.value * CM_PER_M;
  if (measurement.unit === 'ft')
    return (measurement.value * MM_PER_INCH * INCHES_PER_FOOT) / MM_PER_CM;
  if (measurement.unit === 'in') return (measurement.value * MM_PER_INCH) / MM_PER_CM;
  return measurement.value;
}

/** One band of a table, by position, so a table that shrank fails loudly here. */
function at(table: readonly Band[], index: number): Band {
  const band = table[index];
  if (band === undefined) throw new Error(`No band at ${String(index)}.`);
  return band;
}

describe('the figure behind a band', () => {
  it('takes a closed band at its middle', () => {
    expect(figureOf(at(lengthBands('metric'), 1))).toBe(150);
  });

  it('takes the bottom band at its middle, because it starts at nothing', () => {
    // It was planned at 100, which is the most a bed under a metre can be and
    // a figure no gardener stated. Under 1 m is nought to one metre and its
    // middle is half of one.
    expect(figureOf(at(lengthBands('metric'), 0))).toBe(50);
    expect(figureOf(at(depthBands('metric'), 0))).toBe(5);
  });

  it('takes the one band open at the top at its floor, which understates it', () => {
    expect(figureOf(at(lengthBands('metric'), 3))).toBe(400);
  });

  it('plans the deepest band at its floor and never above it', () => {
    // The rule the deeper band was added under: an open band is still planned at
    // the least it can be, so a bed reported deeper than it is never happens.
    expect(figureOf(at(depthBands('metric'), 4))).toBe(60);
    expect(figureOf(at(depthBands('imperial'), 4))).toBeCloseTo(60.96);
  });

  it('leaves every band below the two new ones exactly where it was', () => {
    expect(
      depthBands('imperial')
        .slice(0, 3)
        .map((band) => band.id),
    ).toEqual(['under-4in', '4in-8in', '8in-12in']);
    expect(figureOf(at(depthBands('imperial'), 2))).toBeCloseTo(25.4);
    expect(figureOf(at(depthBands('metric'), 2))).toBe(25);
  });

  it('converts a foot exactly, because the inch is a defined length', () => {
    expect(figureOf(at(lengthBands('imperial'), 0))).toBeCloseTo(45.72);
    expect(figureOf(at(depthBands('imperial'), 0))).toBeCloseTo(5.08);
  });

  it('never plans a band above what it says or below where it starts', () => {
    // The rule this whole module rests on, swept rather than sampled: a figure
    // outside its own band is a figure the gardener never gave. The bottom band
    // is the one that broke it, planning `Under 4 in` at four inches, so a three
    // centimetre seed tray was stored as 10.16 cm and five curated crops were
    // ticked as rooting in it.
    for (const system of ['metric', 'imperial'] as const) {
      for (const table of [lengthBands(system), depthBands(system)]) {
        for (const band of table) {
          const figure = figureOf(band);
          const low = centimetresOf(band.from);
          expect(figure).toBeGreaterThanOrEqual(low);
          if (band.to === null) continue;
          expect(figure).toBeLessThanOrEqual(centimetresOf(band.to));
        }
      }
    }
  });

  it('finds every band again by the identity a container stores it as', () => {
    // What the container's own settings screen reads. It used to recognise the
    // band by the figure it produced, which is right only while the derivation
    // never changes, and the derivation changed on 12 September 2026. The two
    // tables share no identity at all, so an identity settles both which band it
    // is and which system it was pressed in.
    for (const system of ['metric', 'imperial'] as const) {
      for (const band of lengthBands(system)) {
        expect(bandNamed('length', band.id)).toEqual(band);
        expect(bandNamed('width', band.id)).toEqual(band);
      }
      for (const band of depthBands(system)) {
        expect(bandNamed('depth', band.id)).toEqual(band);
      }
    }
  });
});

describe('the two tables', () => {
  it('offers four length bands and five depth bands in each system', () => {
    for (const system of ['metric', 'imperial'] as const) {
      expect(lengthBands(system)).toHaveLength(4);
      // Five since the deepest decision point the catalogue has, twenty-four
      // inches, became a boundary rather than something above the top band.
      expect(depthBands(system)).toHaveLength(5);
    }
  });

  it('starts every table at nothing, so no band is open at the bottom', () => {
    for (const system of ['metric', 'imperial'] as const) {
      for (const table of [lengthBands(system), depthBands(system)]) {
        expect(at(table, 0).from.value).toBe(0);
      }
    }
  });

  it('is chosen per system rather than converted', () => {
    // Three feet is not one metre, and four inches is not ten centimetres. If
    // one table were ever derived from the other these would agree.
    expect(figureOf(at(lengthBands('imperial'), 0))).not.toBe(
      figureOf(at(lengthBands('metric'), 0)),
    );
    expect(figureOf(at(depthBands('imperial'), 0))).not.toBe(figureOf(at(depthBands('metric'), 0)));
  });

  it('runs low to high with no gap between one band and the next', () => {
    for (const system of ['metric', 'imperial'] as const) {
      for (const table of [lengthBands(system), depthBands(system)]) {
        for (let at = 1; at < table.length; at += 1) {
          expect(table[at]?.from).toEqual(table[at - 1]?.to);
        }
      }
    }
  });

  it('gives every band its own identity', () => {
    const ids = [...lengthBands('metric'), ...depthBands('metric')].map((band) => band.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('takes the depth boundaries off the figures the crop records actually state', () => {
    // NC State's Table 18-1 publishes four, eight, twelve and twenty-four
    // inches, and every curated `container_depth_min_cm` is one of the four.
    expect(depthBands('imperial').map((band) => band.to?.value)).toEqual([4, 8, 12, 24, undefined]);
    expect(depthBands('metric').map((band) => band.to?.value)).toEqual([10, 20, 30, 60, undefined]);
  });

  it('carries a boundary for every depth a curated record asks for', () => {
    // The catalogue's two deepest rooting crops each want 61 cm, which is
    // twenty-four inches. Before the deepest band carried that figure, no answer
    // any gardener could give described a bed either crop would grow in.
    const wanted = Object.values(CROP_CATALOGUE)
      .map((crop) => crop.suitability.container_depth_min_cm)
      .filter((depth): depth is number => depth !== undefined);
    const deepestWanted = Math.max(...wanted);
    for (const system of ['metric', 'imperial'] as const) {
      const table = depthBands(system);
      expect(depthSuffices(deepestWanted, figureOf(at(table, table.length - 1)))).toBe(true);
    }
  });
});

describe('what a band says', () => {
  it('joins two ends with the one word between them', () => {
    expect(bandLabel(at(lengthBands('metric'), 1), METRIC, UNDER, LONGER_THAN, BAND_JOINER)).toBe(
      `1 m ${BAND_JOINER} 2 m`,
    );
  });

  it('names an open bottom end and an open top end differently', () => {
    expect(bandLabel(at(depthBands('metric'), 0), METRIC, UNDER, DEEPER_THAN, BAND_JOINER)).toBe(
      'Under 10 cm',
    );
    expect(bandLabel(at(depthBands('metric'), 4), METRIC, UNDER, DEEPER_THAN, BAND_JOINER)).toBe(
      'Deeper than 60 cm',
    );
    expect(
      bandLabel(at(depthBands('imperial'), 4), IMPERIAL, UNDER, DEEPER_THAN, BAND_JOINER),
    ).toBe('Deeper than 24 in');
  });

  it('states the band that used to be open at the top as the two ends it has', () => {
    // It was "Deeper than 12 in" and it is the band a gardener with an
    // eighteen-inch bed answered. It is now closed, so the same gardener says
    // what they have rather than the only thing left to say.
    expect(
      bandLabel(at(depthBands('imperial'), 3), IMPERIAL, UNDER, DEEPER_THAN, BAND_JOINER),
    ).toBe(`12 in ${BAND_JOINER} 24 in`);
  });

  it('writes the unit through the one function that joins a number to one', () => {
    expect(
      bandLabel(at(depthBands('imperial'), 1), IMPERIAL, UNDER, DEEPER_THAN, BAND_JOINER),
    ).toContain('in');
  });
});

describe('finding the band an answer named', () => {
  it('finds it by identity rather than by position', () => {
    expect(bandById(lengthBands('metric'), '2m-4m').id).toBe('2m-4m');
  });

  it('falls back to the first where the identity belongs to the other table', () => {
    // A gardener who changes their unit setting between two runs of the flow
    // carries an id the new table does not have, and a first band is a safer
    // answer than a crash on a screen they have already left behind.
    expect(bandById(lengthBands('metric'), 'over-12ft').id).toBe('under-1m');
  });

  it('refuses a table with no bands in it', () => {
    expect(() => bandById([], 'anything')).toThrow();
  });
});

describe('the middle of a band', () => {
  it('is the one rule the size bands and the sun bands both read', () => {
    // Shared rather than written twice: the sun question asks a band of hours,
    // which carries no unit and cannot go through `figureOf`, and a second
    // halving beside its own table would be a second rule to keep in step. So
    // the sun table's own bottom band is what is read here, rather than the
    // helper held against itself.
    expect(sunHoursFrom('under_4h')).toBe(middleOf(NO_SUN_AT_ALL, SUN_BOUNDARY.few));
    expect(figureOf(at(depthBands('metric'), 1))).toBe(middleOf(10, 20));
  });
});

describe('what follows from the figures', () => {
  it('gives a box its volume in litres', () => {
    expect(bedVolumeLitres(200, 100, 30)).toBe(600);
  });
});
