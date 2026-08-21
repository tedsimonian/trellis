import { defaultUnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import {
  bandById,
  bandLabel,
  bedVolumeLitres,
  depthBands,
  figureOf,
  growingArea,
  lengthBands,
  type Band,
} from './bands';
import { BAND_JOINER, DEEPER_THAN, LONGER_THAN, UNDER } from './copy';
import { depthSuffices } from './depth';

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

  it('takes a band open at the bottom at its top, which understates it', () => {
    expect(figureOf(at(lengthBands('metric'), 0))).toBe(100);
  });

  it('takes a band open at the top at its boundary, which understates it too', () => {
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
    expect(figureOf(at(lengthBands('imperial'), 0))).toBeCloseTo(91.44);
    expect(figureOf(at(depthBands('imperial'), 0))).toBeCloseTo(10.16);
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

describe('what follows from the figures', () => {
  it('states an area in the unit the gardener thinks in', () => {
    expect(growingArea(200, 100, METRIC)).toBe('2.0');
    // Two metres by one is 2.39 square yards, so imperial is not metric rounded.
    expect(growingArea(200, 100, IMPERIAL)).toBe('2.4');
  });

  it('gives a box its volume in litres', () => {
    expect(bedVolumeLitres(200, 100, 30)).toBe(600);
  });
});
