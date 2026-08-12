import type { CropRecord } from '@trellis/crop-schema/pure';
import { defaultUnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { GROWING_AREA, OVERHEAD, SHADED_FROM, SOIL_DEPTH } from './copy';
import { containerNoun, deepestRooting, lengthIn, readBackRows, type ReadBack } from './read-back';

/**
 * What the product says back before it writes anything down.
 *
 * The card's reason for this screen is the whole test: "showing the figure is
 * what lets them catch a band they misjudged". So a row that showed the band
 * back rather than the figure would pass a rendering test and fail the purpose,
 * and these assert the figure.
 */

/** Every curated record, which is what the read-back's last line is read off. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** One row's figure, so a row that stopped being drawn fails here by name. */
function valueOf(read: ReadBack | null, name: string): string {
  const row = read?.rows.find((candidate) => candidate.name === name);
  if (row === undefined) throw new Error(`The read-back has no ${name} row.`);
  return row.value;
}

const METRIC = defaultUnitPreferences('DE');
const IMPERIAL = defaultUnitPreferences('US');

/** A gardener with two raised beds, 1.5 m by 1 m, 25 cm deep, open on one side. */
const TWO_BEDS: OnboardingAnswers = {
  ...NO_ANSWERS,
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 2,
  lengthBandId: lengthBands('metric')[1]?.id ?? '',
  widthBandId: lengthBands('metric')[0]?.id ?? '',
  depthBandId: depthBands('metric')[2]?.id ?? '',
  beside: 'one_side',
  above: 'open_sky',
};

describe('what the read-back has to say', () => {
  it('says nothing until step 3 has been answered', () => {
    expect(readBackRows(NO_ANSWERS, METRIC, CATALOGUE)).toBeNull();
    expect(readBackRows({ ...TWO_BEDS, beside: null }, METRIC, CATALOGUE)).toBeNull();
  });

  it('states the space itself first, in the phrase it will be named', () => {
    const read = readBackRows(TWO_BEDS, METRIC, CATALOGUE);
    expect(read?.rows[0]?.name).toBe('Two raised beds');
  });

  it('shows the figure rather than the band the gardener picked', () => {
    // The band said 20 cm to 30 cm and the figure it planned with is 25.
    expect(valueOf(readBackRows(TWO_BEDS, METRIC, CATALOGUE), SOIL_DEPTH)).toBe('25 cm');
  });

  it('computes the growing area rather than asking for it', () => {
    const read = readBackRows(TWO_BEDS, METRIC, CATALOGUE);
    // Each, because the area is one bed's and the gardener described two.
    expect(valueOf(read, GROWING_AREA)).toBe('1.5 m² each');
    expect(read?.rows[0]?.value).toBe('1.5 m by 1 m');
  });

  it('leaves each off where there is only one of them to be each of', () => {
    const one = readBackRows({ ...TWO_BEDS, count: 1 }, METRIC, CATALOGUE);
    expect(valueOf(one, GROWING_AREA)).toBe('1.5 m²');
  });

  it('states no area and no size for a container, which has neither', () => {
    const pot: OnboardingAnswers = {
      ...TWO_BEDS,
      containerKind: 'pot',
      lengthBandId: null,
      widthBandId: null,
    };
    const read = readBackRows(pot, METRIC, CATALOGUE);
    expect(read?.rows[0]?.value).toBe('');
    expect(read?.rows.map((row) => row.name)).not.toContain(GROWING_AREA);
  });

  it('leaves the overhead row off where the question was never asked', () => {
    const under = readBackRows({ ...TWO_BEDS, above: null }, METRIC, CATALOGUE);
    expect(under?.rows.map((row) => row.name)).toEqual([
      'Two raised beds',
      SOIL_DEPTH,
      GROWING_AREA,
      SHADED_FROM,
    ]);
    expect(readBackRows(TWO_BEDS, METRIC, CATALOGUE)?.rows.map((row) => row.name)).toContain(
      OVERHEAD,
    );
  });

  it('writes every figure in the gardener own units', () => {
    const imperial: OnboardingAnswers = {
      ...TWO_BEDS,
      lengthBandId: lengthBands('imperial')[1]?.id ?? '',
      widthBandId: lengthBands('imperial')[0]?.id ?? '',
      depthBandId: depthBands('imperial')[2]?.id ?? '',
    };
    const read = readBackRows(imperial, IMPERIAL, CATALOGUE);
    // Feet for the bed and inches for the soil, because that is the unit each
    // band table is stated in and it is what the gardener answered in.
    expect(read?.rows[0]?.value).toBe('4.5 ft by 3 ft');
    expect(valueOf(read, SOIL_DEPTH)).toBe('10 in');
    expect(valueOf(read, GROWING_AREA)).toContain('yd²');
  });
});

describe('the line under the rows', () => {
  it('names the deepest curated crop, whichever record that turns out to be', () => {
    const deepest = deepestRooting(CATALOGUE);
    expect(deepest).not.toBeNull();
    const line = readBackRows(TWO_BEDS, METRIC, CATALOGUE)?.depthLine ?? '';
    expect(line.toLowerCase()).toContain((deepest?.crop.common_name ?? '').toLowerCase());
  });

  it('reads the depth off the record rather than off a constant', () => {
    const deepest = deepestRooting(CATALOGUE);
    const line = readBackRows(TWO_BEDS, METRIC, CATALOGUE)?.depthLine ?? '';
    expect(line).toContain(lengthIn(deepest?.depthCm ?? 0, METRIC));
  });

  it('states the shortfall and never refuses', () => {
    const shallow: OnboardingAnswers = {
      ...TWO_BEDS,
      depthBandId: depthBands('metric')[0]?.id ?? '',
    };
    const read = readBackRows(shallow, METRIC, CATALOGUE);
    expect(read?.depthLine).toContain('shallow');
    // The rows are unchanged, because nothing here narrows the shortlist early.
    expect(read?.rows).toHaveLength(5);
  });

  it('says so plainly when everything fits', () => {
    const deep: OnboardingAnswers = { ...TWO_BEDS, depthBandId: depthBands('metric')[3]?.id ?? '' };
    const deepest = deepestRooting(CATALOGUE);
    const fits = (deepest?.depthCm ?? 0) <= 30;
    expect(readBackRows(deep, METRIC, CATALOGUE)?.depthLine.startsWith('Deep enough')).toBe(fits);
  });
});

describe('what a container is called', () => {
  it('counts one of them and several of them differently', () => {
    expect(containerNoun('raised_bed', 1)).toBe('raised bed');
    expect(containerNoun('raised_bed', 2)).toBe('raised beds');
    expect(containerNoun('ground', 1)).toBe('bed in the ground');
    expect(containerNoun('ground', 3)).toBe('beds in the ground');
  });
});
