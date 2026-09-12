import { HEAT_RUN_DAYS, forecastDays } from '@trellis/domain';
import type { CropHeat } from '@trellis/crop-schema';
import { describe, expect, it } from 'vitest';

import { firstHeatRun } from './heat-run.js';
import { APRIL_DATES, day } from './fixtures.test-helper.js';

/**
 * A heat group shaped like a curated one, with only the fields the run search
 * reads filled in.
 *
 * The one place in the heat tests that does not use a real crop record, and
 * deliberately: this is arithmetic over a forecast, and the point of these
 * cases is to vary the thresholds independently of any crop. The rule tests in
 * `generate.test.ts` run against the curated records instead.
 */
function heatGroup(overrides: Partial<CropHeat> = {}): CropHeat {
  return {
    response: 'bolt',
    day_max_temp_c: { min: 26.7, max: 26.7 },
    night_min_temp_c: undefined,
    stages_at_risk: ['vegetative'],
    relief: ['shade'],
    confidence: 'high',
    field_confidence: {},
    sources: [],
    conflicts: [],
    ...overrides,
  };
}

/**
 * The days either side of a gap, for the cases where one is missing altogether.
 *
 * 17 April is the day the source gave an incomplete reading for, so it is
 * dropped from the forecast rather than written down as a day with no weather,
 * and none of the rows below carries it.
 */
const FIRST_HOT_DAY = '2027-04-15';
const SECOND_HOT_DAY = '2027-04-16';
const HOT_AGAIN_AFTER_THE_GAP = '2027-04-18';
const THE_DAY_AFTER_THAT = '2027-04-19';

/** A forecast built from a pattern of daily maxima, one per April date. */
function forecastOf(maxima: readonly number[], minima: readonly number[] = []) {
  return forecastDays(
    maxima.map((max, index) =>
      day(APRIL_DATES[index] ?? `2027-05-0${String(index)}`, {
        temperature_max_c: max,
        temperature_min_c: minima[index] ?? 10,
      }),
    ),
  );
}

describe('finding a run of hot days', () => {
  it('needs more than one hot day, because one hot afternoon is not the event', () => {
    const days = forecastOf([30, 15, 15, 15, 15, 15, 15]);

    expect(firstHeatRun(days, heatGroup())).toBeNull();
  });

  it('fires on the shortest run the sources describe', () => {
    const days = forecastOf([15, 30, 31, 15, 15, 15, 15]);
    const run = firstHeatRun(days, heatGroup());

    expect(run?.days).toBe(HEAT_RUN_DAYS);
    expect(run?.startsOn).toBe('2027-04-16');
  });

  it('counts a day exactly on the threshold, because the record says at or above', () => {
    const days = forecastOf([26.7, 26.7, 15, 15, 15, 15, 15]);

    expect(firstHeatRun(days, heatGroup())?.days).toBe(2);
  });

  it('reports the hottest day of the run, which is the figure the task states', () => {
    const days = forecastOf([15, 28, 33, 29, 15, 15, 15]);
    const run = firstHeatRun(days, heatGroup());

    expect(run?.days).toBe(3);
    expect(run?.peakTemperatureC).toBe(33);
  });

  it('takes the first run rather than the worst one', () => {
    // A hotter run later in the week does not change what happens on Friday.
    const days = forecastOf([28, 28, 15, 15, 40, 41, 15]);

    expect(firstHeatRun(days, heatGroup())?.startsOn).toBe('2027-04-15');
  });

  it('never treats a day the forecast does not reach as a cool one', () => {
    // The last day is hot and the day after it is unknown, which is one hot day
    // and not the start of a run.
    const days = forecastOf([15, 15, 15, 15, 15, 15, 35]);

    expect(firstHeatRun(days, heatGroup())).toBeNull();
  });

  it('never treats a day the forecast never had as a hot one', () => {
    // Two hot rows with a day nobody forecast between them are one hot day each.
    // Counted by position they were a run, which is the absent day read as hot.
    const days = forecastDays([
      day(SECOND_HOT_DAY, { temperature_max_c: 30 }),
      day(HOT_AGAIN_AFTER_THE_GAP, { temperature_max_c: 31 }),
    ]);

    expect(firstHeatRun(days, heatGroup())).toBeNull();
  });

  it('counts a run up to the gap and no further', () => {
    // Four hot rows, and only the first two of them are consecutive days, so the
    // run is two days long. Counted by position it was four, which is the figure
    // the card would have told the gardener the forecast still holds.
    const days = forecastDays([
      day(FIRST_HOT_DAY, { temperature_max_c: 30 }),
      day(SECOND_HOT_DAY, { temperature_max_c: 31 }),
      day(HOT_AGAIN_AFTER_THE_GAP, { temperature_max_c: 32 }),
      day(THE_DAY_AFTER_THAT, { temperature_max_c: 33 }),
    ]);
    const run = firstHeatRun(days, heatGroup());

    expect(run?.startsOn).toBe(FIRST_HOT_DAY);
    expect(run?.days).toBe(2);
  });

  it('carries the spell out to the last hot day the forecast can see', () => {
    // The run is two days and the heat holds for five, so the cloth stays up for
    // five: the card's window runs to here rather than to the end of the run.
    const days = forecastOf([15, 30, 31, 30, 30, 30, 15]);

    expect(firstHeatRun(days, heatGroup())?.days).toBe(5);
    expect(firstHeatRun(days, heatGroup())?.lastHotDay).toBe('2027-04-20');
  });

  it('does not let one cool morning inside a spell end it', () => {
    // Nobody takes the shade cloth off for one mild Thursday and puts it back on
    // Friday, so the spell reaches past the cool day to the hot one after it.
    const days = forecastOf([30, 30, 15, 30, 30, 15, 15]);
    const run = firstHeatRun(days, heatGroup());

    expect(run?.days).toBe(2);
    expect(run?.startsOn).toBe('2027-04-15');
    expect(run?.lastHotDay).toBe('2027-04-19');
  });

  it('ends the spell on the run itself where nothing later is hot', () => {
    const days = forecastOf([15, 30, 31, 15, 15, 15, 15]);

    expect(firstHeatRun(days, heatGroup())?.lastHotDay).toBe('2027-04-17');
  });

  it('needs the night as well, where the record makes the response depend on it', () => {
    const heat = heatGroup({ night_min_temp_c: { min: 21.1, max: 21.1 } });
    // Two hot days, and the plant gets a cool night between them to recover in.
    const days = forecastOf([32, 32, 15, 15, 15, 15, 15], [14, 14]);

    expect(firstHeatRun(days, heat)).toBeNull();
    expect(firstHeatRun(forecastOf([32, 32, 15, 15, 15, 15, 15], [22, 22]), heat)?.days).toBe(2);
  });
});
