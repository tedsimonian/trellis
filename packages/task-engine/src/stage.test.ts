import { describe, expect, it } from 'vitest';

import {
  advancedPlanting,
  plantingAfterSowing,
  stageEnteredByCompleting,
  standingOn,
} from './stage.js';
import { planting, realCrops } from './fixtures.test-helper.js';

/**
 * The stage machine, against the real curated spines rather than invented ones.
 *
 * A made-up record would prove the walk agrees with the test author. Radish is
 * the spine the walkthrough named, and basil is the one crop in the catalogue
 * whose last stage is reached by time alone, so between them they cover both
 * halves of what this file can and cannot settle.
 */

const crops = await realCrops();

/** The radish record, which every walk below is made against. */
const radish = crops.get('radish');
if (radish === undefined) throw new Error('The radish record is missing.');

/** Basil, whose harvest is entered by time and is the one the seeded season reaches. */
const basil = crops.get('basil');
if (basil === undefined) throw new Error('The basil record is missing.');

describe('stageEnteredByCompleting', () => {
  it('names the stage the record says a completed job enters', () => {
    expect(stageEnteredByCompleting(radish.stages, 'sow.direct')?.stage_key).toBe('sown');
    expect(stageEnteredByCompleting(basil.stages, 'transplant')?.stage_key).toBe('vegetative');
  });

  it('names nothing where the record has no such gate', () => {
    expect(stageEnteredByCompleting(radish.stages, 'transplant')).toBeUndefined();
  });
});

describe('standingOn', () => {
  it('leaves a planting nobody has started exactly where it is', () => {
    const seed = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'planned',
      current_stage_key: 'sown',
      stage_entered_on: '2027-04-15',
    });
    // A year later, so nothing about the answer can be a matter of arithmetic.
    const standing = standingOn(radish, seed, '2028-04-15');
    expect(standing.stageKey).toBe('sown');
    expect(standing.waitingOn.kind).toBe('not_started');
  });

  it('names the observation a sown planting is waiting on, and its own prompt', () => {
    const sown = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'sown',
      stage_entered_on: '2027-04-15',
    });
    const standing = standingOn(radish, sown, '2028-04-15');
    expect(standing.stageKey).toBe('sown');
    expect(standing.waitingOn).toStrictEqual({
      kind: 'observation',
      stageKey: 'germinated',
      prompt: 'Can you see a line of small green shoots along the row?',
    });
  });

  it('holds a planting until the day the record names, then moves it', () => {
    const germinated = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'germinated',
      stage_entered_on: '2027-04-15',
    });
    // `seedling` is entered by `elapsed_days: 7` on this record.
    expect(standingOn(radish, germinated, '2027-04-21').stageKey).toBe('germinated');
    expect(standingOn(radish, germinated, '2027-04-22').stageKey).toBe('seedling');
  });

  it('names the day a timed stage opens while the planting is still waiting', () => {
    const germinated = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'germinated',
      stage_entered_on: '2027-04-15',
    });
    expect(standingOn(radish, germinated, '2027-04-21').waitingOn).toStrictEqual({
      kind: 'elapsed',
      stageKey: 'seedling',
      on: '2027-04-22',
    });
  });

  it('walks every timed gate in one pass and stops at the first it cannot read', () => {
    const germinated = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'germinated',
      stage_entered_on: '2027-04-15',
    });
    // Seven days to `seedling` and seven more to `vegetative`, and `harvest` is
    // an observation, so the walk stops there however long it is given.
    const standing = standingOn(radish, germinated, '2027-06-30');
    expect(standing.stageKey).toBe('vegetative');
    expect(standing.enteredOn).toBe('2027-04-29');
    expect(standing.waitingOn.kind).toBe('observation');
  });

  it('names the job a stage entered by a completion is waiting on', () => {
    const seedling = planting({
      id: 'p',
      crop_slug: 'basil',
      status: 'active',
      current_stage_key: 'seedling',
      stage_entered_on: '2027-04-15',
      raised_under_cover: true,
    });
    expect(standingOn(basil, seedling, '2028-04-15').waitingOn).toStrictEqual({
      kind: 'task',
      stageKey: 'vegetative',
      family: 'transplant',
    });
  });

  it('names the second condition where the plant was sown where it stands', () => {
    const seedling = planting({
      id: 'p',
      crop_slug: 'basil',
      status: 'active',
      current_stage_key: 'seedling',
      stage_entered_on: '2027-04-15',
      raised_under_cover: false,
    });
    const wait = standingOn(basil, seedling, '2028-04-15').waitingOn;
    expect(wait.kind).toBe('observation');
    expect(wait).toMatchObject({ stageKey: 'vegetative' });
  });

  it('says so at the end of the spine', () => {
    const picked = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'harvest',
      stage_entered_on: '2027-04-15',
    });
    expect(standingOn(radish, picked, '2028-04-15').waitingOn).toStrictEqual({
      kind: 'end_of_spine',
    });
  });

  it('leaves a planting standing on a key this record no longer publishes', () => {
    const stray = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      // Radish stops at harvest, so this is a stage its spine has never held.
      current_stage_key: 'flowering',
      stage_entered_on: '2027-04-15',
    });
    const standing = standingOn(radish, stray, '2028-04-15');
    expect(standing.stageKey).toBe('flowering');
    expect(standing.waitingOn).toStrictEqual({ kind: 'off_spine' });
  });

  it('reaches the same stage whether the days are walked or jumped', () => {
    const germinated = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'germinated',
      stage_entered_on: '2027-04-15',
    });
    const jumped = standingOn(radish, germinated, '2027-05-01');
    let walked = germinated;
    for (let offset = 0; offset <= 16; offset += 1) {
      const date = new Date(Date.UTC(2027, 3, 15 + offset)).toISOString().slice(0, 10);
      walked = advancedPlanting(radish, walked, date);
    }
    expect(walked.current_stage_key).toBe(jumped.stageKey);
    expect(walked.stage_entered_on).toBe(jumped.enteredOn);
  });
});

describe('advancedPlanting', () => {
  it('hands the same object back when nothing moved', () => {
    const sown = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'sown',
      stage_entered_on: '2027-04-15',
    });
    expect(advancedPlanting(radish, sown, '2028-04-15')).toBe(sown);
  });

  it('moves only the stage and the day it was entered', () => {
    const germinated = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'germinated',
      stage_entered_on: '2027-04-15',
      started_on: '2027-04-08',
      last_watered_on: '2027-04-20',
    });
    const grown = advancedPlanting(radish, germinated, '2027-04-22');
    expect(grown).toStrictEqual({
      ...germinated,
      current_stage_key: 'seedling',
      stage_entered_on: '2027-04-22',
    });
  });

  it('never advances a planting nobody has started', () => {
    const seed = planting({
      id: 'p',
      crop_slug: 'basil',
      status: 'planned',
      current_stage_key: 'sown',
      stage_entered_on: '2027-04-15',
    });
    expect(advancedPlanting(basil, seed, '2028-04-15')).toBe(seed);
  });
});

describe('plantingAfterSowing', () => {
  // The one move that can honestly say a seed went in, shared so that the phone
  // and the simulator cannot come to disagree about what answering a sowing job
  // means.

  it('puts a chosen planting in the ground, dated from the gardener s own answer', () => {
    const chosen = planting({ id: 'p', crop_slug: 'radish', stage_entered_on: '2027-04-01' });

    const sown = plantingAfterSowing(radish, chosen, 'sow.direct', '2027-04-15');

    expect(sown.status).toBe('active');
    expect(sown.started_on).toBe('2027-04-15');
    expect(sown.stage_entered_on).toBe('2027-04-15');
    expect(sown.current_stage_key).toBe('sown');
    expect(sown.raised_under_cover).toBe(false);
  });

  it('says the seed went into a tray where that is the job they answered', () => {
    const chosen = planting({ id: 'p', crop_slug: 'basil' });

    expect(plantingAfterSowing(basil, chosen, 'sow.indoor', '2027-04-15').raised_under_cover).toBe(
      true,
    );
  });

  it('leaves a planting that is already growing exactly as it is', () => {
    const growing = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      started_on: '2027-04-05',
    });

    expect(plantingAfterSowing(radish, growing, 'sow.direct', '2027-04-15')).toBe(growing);
  });

  it('leaves a planting alone where the job answered was not a sowing', () => {
    const chosen = planting({ id: 'p', crop_slug: 'radish' });

    expect(plantingAfterSowing(radish, chosen, 'sow.succession', '2027-04-15')).toBe(chosen);
    expect(plantingAfterSowing(radish, chosen, 'water.outdoor', '2027-04-15')).toBe(chosen);
  });
});
