import type { CropRecord } from '@trellis/crop-schema/pure';
import { defaultUnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { TableFigure } from '../figures';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, figureOf, lengthBands } from './bands';
import {
  DEEPER_THAN,
  GROWING_AREA,
  MY_OWN_GUESS,
  OVER,
  OVERHEAD,
  SHADED_FROM,
  SOIL_DEPTH,
  SUN_A_DAY,
  UNDER,
} from './copy';
import { containerNoun, deepestRooting, lengthIn, readBackRows, type ReadBack } from './read-back';

/**
 * What the product says back before it writes anything down.
 *
 * The card's reason for this screen is the whole test: "showing the figure is
 * what lets them catch a band they misjudged". So a row that showed the band
 * back rather than the figure would pass a rendering test and fail the purpose,
 * and these assert the figure.
 */

/**
 * The crops the read-back is told are on offer, which is what its last line reads.
 *
 * Every curated record here, because what this file is about is what the module
 * says about a set it is handed. Which crops a space is really offered is the
 * shortlist's own judgement and moves with the day, and `read-back-verdict.test.ts`
 * is where that is measured, over every depth band in both unit systems.
 */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** One row, so a row that stopped being drawn fails here by name. */
function rowOf(read: ReadBack | null, name: string): TableFigure {
  const row = read?.rows.find((candidate) => candidate.name === name);
  if (row === undefined) throw new Error(`The read-back has no ${name} row.`);
  return row;
}

/** A row's whole answer, as the gardener reads it. */
function valueOf(read: ReadBack | null, name: string): string {
  return said(rowOf(read, name));
}

/** Every run of a row, run together. */
function said(row: TableFigure | undefined): string {
  return (row?.answer ?? []).map((run) => run.text).join('');
}

/** Only the runs the row marks out as measurements. */
function measuredIn(row: TableFigure | undefined): readonly string[] {
  return (row?.answer ?? []).filter((run) => run.measured).map((run) => run.text);
}

const METRIC = defaultUnitPreferences('DE');
const IMPERIAL = defaultUnitPreferences('US');

/** The deepest band a gardener can answer with, which is the one open at the top. */
function deepestBand(system: 'metric' | 'imperial'): string {
  const table = depthBands(system);
  return table[table.length - 1]?.id ?? '';
}

/**
 * A gardener with two raised beds, 1.5 m by 1 m, 25 cm deep, six to eight hours
 * of sun, open on one side.
 */
const TWO_BEDS: OnboardingAnswers = {
  ...NO_ANSWERS,
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 2,
  lengthBandId: lengthBands('metric')[1]?.id ?? '',
  widthBandId: lengthBands('metric')[0]?.id ?? '',
  depthBandId: depthBands('metric')[2]?.id ?? '',
  sunHours: '6h_to_8h',
  beside: 'one_side',
  above: 'open_sky',
};

describe('what the read-back has to say', () => {
  it('says nothing until step 3 has been answered', () => {
    expect(readBackRows(NO_ANSWERS, METRIC, CATALOGUE)).toBeNull();
    expect(readBackRows({ ...TWO_BEDS, beside: null }, METRIC, CATALOGUE)).toBeNull();
    expect(readBackRows({ ...TWO_BEDS, sunHours: null }, METRIC, CATALOGUE)).toBeNull();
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
    expect(said(read?.rows[0])).toBe('1.5 m by 1 m');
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
    expect(said(read?.rows[0])).toBe('');
    expect(read?.rows.map((row) => row.name)).not.toContain(GROWING_AREA);
  });

  it('leaves the overhead row off where the question was never asked', () => {
    const under = readBackRows({ ...TWO_BEDS, above: null }, METRIC, CATALOGUE);
    expect(under?.rows.map((row) => row.name)).toEqual([
      'Two raised beds',
      SOIL_DEPTH,
      GROWING_AREA,
      SUN_A_DAY,
      SHADED_FROM,
    ]);
    expect(readBackRows(TWO_BEDS, METRIC, CATALOGUE)?.rows.map((row) => row.name)).toContain(
      OVERHEAD,
    );
  });

  it('marks the measurements out and leaves the words around them alone', () => {
    // The card sets `1.5 m`, `1 m`, `25 cm` and the area apart from the words
    // beside them, and leaves an answer that is not a measurement at all in the
    // weight of the row. A value assembled into one string cannot say that.
    const read = readBackRows(TWO_BEDS, METRIC, CATALOGUE);
    expect(measuredIn(read?.rows[0])).toEqual(['1.5 m', '1 m']);
    expect(measuredIn(rowOf(read, SOIL_DEPTH))).toEqual(['25 cm']);
    expect(measuredIn(rowOf(read, GROWING_AREA))).toEqual(['1.5 m²']);
    expect(measuredIn(rowOf(read, SHADED_FROM))).toEqual([]);
    expect(measuredIn(rowOf(read, OVERHEAD))).toEqual([]);
  });

  it('leaves the joiner and the word after the area unmarked', () => {
    const read = readBackRows(TWO_BEDS, METRIC, CATALOGUE);
    const unmarked = (row: TableFigure): readonly string[] =>
      row.answer.filter((run) => !run.measured).map((run) => run.text);
    expect(unmarked(rowOf(read, 'Two raised beds'))).toEqual([' by ']);
    expect(unmarked(rowOf(read, GROWING_AREA))).toEqual([' each']);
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
    expect(said(read?.rows[0])).toBe('4.5 ft by 3 ft');
    expect(valueOf(read, SOIL_DEPTH)).toBe('10 in');
    expect(valueOf(read, GROWING_AREA)).toContain('yd²');
  });
});

describe('the depth row against what the gardener actually answered', () => {
  it('says back the words on the deepest band rather than a flat figure', () => {
    // Finding 6 of the walkthrough of 20 August 2026: somebody who answered
    // "more than twelve inches" was told their soil was twelve inches.
    const deep: OnboardingAnswers = { ...TWO_BEDS, depthBandId: deepestBand('metric') };
    expect(valueOf(readBackRows(deep, METRIC, CATALOGUE), SOIL_DEPTH)).toBe(`${DEEPER_THAN} 60 cm`);
    const imperial: OnboardingAnswers = { ...TWO_BEDS, depthBandId: deepestBand('imperial') };
    expect(valueOf(readBackRows(imperial, IMPERIAL, CATALOGUE), SOIL_DEPTH)).toBe(
      `${DEEPER_THAN} 24 in`,
    );
  });

  it('says back the words on the shallowest band too, which is open at the bottom', () => {
    const shallow: OnboardingAnswers = {
      ...TWO_BEDS,
      depthBandId: depthBands('imperial')[0]?.id ?? '',
    };
    expect(valueOf(readBackRows(shallow, IMPERIAL, CATALOGUE), SOIL_DEPTH)).toBe(`${UNDER} 4 in`);
  });

  it('marks the figure out and leaves the word in front of it alone', () => {
    const deep: OnboardingAnswers = { ...TWO_BEDS, depthBandId: deepestBand('metric') };
    const row = rowOf(readBackRows(deep, METRIC, CATALOGUE), SOIL_DEPTH);
    expect(measuredIn(row)).toEqual(['60 cm']);
    expect(row.answer.filter((run) => !run.measured).map((run) => run.text)).toEqual([
      `${DEEPER_THAN} `,
    ]);
  });

  it('states the figure alone on a band that has two ends', () => {
    // The card's own rule, and its own reason: showing the figure is what lets a
    // gardener catch a band they misjudged. Only an open band has no middle.
    const middling: OnboardingAnswers = {
      ...TWO_BEDS,
      depthBandId: depthBands('imperial')[3]?.id ?? '',
    };
    expect(valueOf(readBackRows(middling, IMPERIAL, CATALOGUE), SOIL_DEPTH)).toBe('18 in');
  });

  it('states the same figure it plans with, on every band in both systems', () => {
    // The two must agree: a row that read back one depth while the shortlist
    // planned another is the defect this screen exists to catch.
    for (const [system, units] of [
      ['metric', METRIC],
      ['imperial', IMPERIAL],
    ] as const) {
      for (const band of depthBands(system)) {
        const answers: OnboardingAnswers = { ...TWO_BEDS, depthBandId: band.id };
        const row = rowOf(readBackRows(answers, units, CATALOGUE), SOIL_DEPTH);
        expect(measuredIn(row)).toEqual([lengthIn(figureOf(band), units)]);
      }
    }
  });
});

describe('the sun row, which is the answer the whole plan narrows on', () => {
  it('states the figure the plan will use rather than the band that was pressed', () => {
    // The depth row's own rule, for the same stated reason: "showing the figure
    // is what lets them catch a band they misjudged".
    expect(valueOf(readBackRows(TWO_BEDS, METRIC, CATALOGUE), SUN_A_DAY)).toBe('7 hours');
  });

  it('marks the figure out and leaves any word around it alone', () => {
    const row = rowOf(readBackRows(TWO_BEDS, METRIC, CATALOGUE), SUN_A_DAY);
    expect(row.answer.filter((run) => run.measured).map((run) => run.text)).toEqual(['7 hours']);
  });

  it('keeps the word from the control on the band that is open at the top', () => {
    const sunny: OnboardingAnswers = { ...TWO_BEDS, sunHours: 'over_8h' };
    expect(valueOf(readBackRows(sunny, METRIC, CATALOGUE), SUN_A_DAY)).toBe(`${OVER} 8 hours`);
  });

  it('says the figure is its own guess where the gardener has not watched the bed', () => {
    // The vague answer is a real answer and plans a real garden, and it is
    // still not a measurement: printing a bare figure would be the product
    // telling the gardener something they never said.
    const vague: OnboardingAnswers = { ...TWO_BEDS, sunHours: 'not_sure' };
    expect(valueOf(readBackRows(vague, METRIC, CATALOGUE), SUN_A_DAY)).toBe(
      `6 hours, ${MY_OWN_GUESS}`,
    );
  });

  it('reads the same in both unit systems, because hours are not a unit setting', () => {
    expect(valueOf(readBackRows(TWO_BEDS, IMPERIAL, CATALOGUE), SUN_A_DAY)).toBe(
      valueOf(readBackRows(TWO_BEDS, METRIC, CATALOGUE), SUN_A_DAY),
    );
  });
});

describe('the line under the rows', () => {
  it('names the deepest crop on offer, whichever record that turns out to be', () => {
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
    expect(read?.rows).toHaveLength(6);
  });

  it('says so plainly when everything fits', () => {
    const deep: OnboardingAnswers = { ...TWO_BEDS, depthBandId: deepestBand('metric') };
    expect(readBackRows(deep, METRIC, CATALOGUE)?.depthLine.startsWith('Deep enough')).toBe(true);
  });

  it('still states the shortfall in the band below the deepest one', () => {
    // Thirty to sixty centimetres is planned at forty-five, which is short of
    // the sixty-one the deepest rooting crop wants. The line has to say so.
    const middling: OnboardingAnswers = {
      ...TWO_BEDS,
      depthBandId: depthBands('metric')[3]?.id ?? '',
    };
    expect(readBackRows(middling, METRIC, CATALOGUE)?.depthLine).toContain('shallow');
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
