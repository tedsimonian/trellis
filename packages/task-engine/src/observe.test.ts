import { WINDOW_BOUNDS_BY_FAMILY, type Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { generateCandidates } from './generate.js';
import { OBSERVATION_TEMPLATE_BY_STAGE, isStageObservation, stageObservedBy } from './observe.js';
import { standingOn } from './stage.js';
import { synthesise } from './synthesise.js';
import { TEMPLATES_BY_ID } from './templates.js';
import { validateCandidates } from './validate.js';
import { contextAt, METRIC_UNITS, planting, realCrops } from './fixtures.test-helper.js';

/** Milliseconds in one hour, for reading a window back as a number of days. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/** Hours in one day, for the same. */
const HOURS_PER_DAY = 24;

/**
 * A cherry tomato that has been standing on `fruiting` since a stated day.
 *
 * The record's `fruiting` stage is followed by `harvest`, which is a
 * `user_observation`, so this is the plant every test below is about.
 */
function fruitingTomato(enteredOn: string) {
  return planting({
    id: 'tomato',
    crop_slug: 'cherry-tomato',
    status: 'active',
    current_stage_key: 'fruiting',
    stage_entered_on: enteredOn,
    started_on: '2027-05-05',
  });
}

/** Every question one pass over a space produced, released or not. */
function questionsIn(candidates: readonly { readonly template_id: string }[]): readonly string[] {
  return candidates.map((one) => one.template_id).filter(isStageObservation);
}

/** How many days a window covers, read back off the two instants. */
function windowDays(candidate: { readonly window_start: Date; readonly window_end: Date }): number {
  return (
    (candidate.window_end.getTime() - candidate.window_start.getTime()) /
    (MILLISECONDS_PER_HOUR * HOURS_PER_DAY)
  );
}

describe('the six stage questions', () => {
  it('covers every stage any curated record gates on a look', async () => {
    // The gate that keeps the table honest. A record curated with an
    // observation on a stage nothing asks about would leave that planting stuck
    // for ever with no card anywhere, which is the failure this whole rule
    // exists to end.
    const crops = await realCrops();
    const gated = new Set(
      [...crops.values()].flatMap((crop) =>
        crop.stages.flatMap((stage) =>
          stage.entry_condition.kind === 'user_observation' ? [stage.stage_key] : [],
        ),
      ),
    );
    for (const stageKey of gated) {
      expect(OBSERVATION_TEMPLATE_BY_STAGE[stageKey]).toBeDefined();
    }
  });

  it('names a template that is in the catalogue for each of them', () => {
    for (const id of Object.values(OBSERVATION_TEMPLATE_BY_STAGE)) {
      expect(TEMPLATES_BY_ID.get(id)?.family).toBe('observe.confirm');
    }
  });

  it('reads a stage back off the template that asked about it', () => {
    for (const [stageKey, id] of Object.entries(OBSERVATION_TEMPLATE_BY_STAGE)) {
      expect(stageObservedBy(id)).toBe(stageKey);
    }
    expect(stageObservedBy('observe.confirm.missed_job')).toBeNull();
    expect(stageObservedBy('water.outdoor.dry_spell')).toBeNull();
  });
});

describe('asking what the plant looks like', () => {
  it('asks the question the record itself states, unchanged', async () => {
    // The cherry tomato's `fruiting` stage runs 20 to 35 days, so a plant that
    // entered it on 12 July is exactly at the bottom of its own band on 1
    // August and there is something worth looking for.
    const context = await contextAt('2027-08-01', [fruitingTomato('2027-07-12')]);
    const { candidates } = generateCandidates(context);
    const question = candidates.find((one) => isStageObservation(one.template_id));

    expect(question?.template_id).toBe('observe.confirm.harvest');
    const crops = await realCrops();
    const harvest = crops
      .get('cherry-tomato')
      ?.stages.find((stage) => stage.stage_key === 'harvest');
    const curated =
      harvest?.entry_condition.kind === 'user_observation' ? harvest.entry_condition.prompt : '';
    expect(curated).not.toBe('');
    expect(question?.slot_values['observation']).toBe(curated);

    // And it is the card body, whole, so the gardener reads the curated
    // question rather than a shortened version of it.
    const written = synthesise(question!, context.at, METRIC_UNITS);
    expect(written.card_body).toBe(curated);
    expect(written.headline).toBe('Check whether the cherry tomato is ready');
  });

  it('says nothing while the plant is too young for there to be anything to see', async () => {
    const context = await contextAt('2027-07-20', [fruitingTomato('2027-07-12')]);
    const { candidates, held } = generateCandidates(context);

    expect(questionsIn(candidates)).toStrictEqual([]);
    expect(held.map((one) => one.reason)).toContain(
      'the cherry tomato typically takes 12 more days to reach harvest, so there is nothing to see yet',
    );
  });

  it('opens the question on the first day of the band and not before', async () => {
    // 20 days after entering `fruiting` is the bottom of the record's band.
    const quiet = await contextAt('2027-07-31', [fruitingTomato('2027-07-12')]);
    const due = await contextAt('2027-08-01', [fruitingTomato('2027-07-12')]);

    expect(questionsIn(generateCandidates(quiet).candidates)).toStrictEqual([]);
    expect(questionsIn(generateCandidates(due).candidates)).toStrictEqual([
      'observe.confirm.harvest',
    ]);
  });

  it('stands for the width of the band the crop states, inside the family bounds', async () => {
    const context = await contextAt('2027-08-01', [fruitingTomato('2027-07-12')]);
    const { candidates } = generateCandidates(context);
    const question = candidates.find((one) => isStageObservation(one.template_id));

    // The cherry tomato's `fruiting` band is 20 to 35 days, so fifteen days of
    // honest uncertainty, which the family's own seven day ceiling clamps.
    expect(windowDays(question!)).toBe(7);
    expect(windowDays(question!) * HOURS_PER_DAY).toBeLessThanOrEqual(
      WINDOW_BOUNDS_BY_FAMILY['observe.confirm'].maxHours,
    );
  });

  it('never asks about a plant nobody has put in the ground', async () => {
    const context = await contextAt('2027-08-01', [
      planting({ id: 'later', crop_slug: 'cherry-tomato', status: 'planned' }),
    ]);
    expect(questionsIn(generateCandidates(context).candidates)).toStrictEqual([]);
  });

  it('counts the band from the stage the plant is standing on, not the one it was stored on', async () => {
    // A radish stored on `seedling` walks two `elapsed_days` gates on its own
    // and is standing on `vegetative` a month later. The band that decides when
    // to ask is `vegetative`'s 10 to 20 days, counted from the day the walker
    // says that stage was entered. Reading the stored key instead counted
    // `seedling`'s band from `vegetative`'s day, which asked too early.
    const stored = planting({
      id: 'radish',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'seedling',
      stage_entered_on: '2027-06-01',
      started_on: '2027-05-20',
    });
    const crops = await realCrops();
    const walked = standingOn(crops.get('radish')!, stored, '2027-07-10');
    expect(walked.stageKey).toBe('vegetative');

    const tooSoon = await contextAt(walked.enteredOn, [stored]);
    expect(questionsIn(generateCandidates(tooSoon).candidates)).toStrictEqual([]);

    const due = await contextAt('2027-07-10', [stored]);
    expect(questionsIn(generateCandidates(due).candidates)).toStrictEqual([
      'observe.confirm.harvest',
    ]);
  });
});

describe('one question a morning', () => {
  /** Two plants standing on `fruiting`, the first of them waiting longer. */
  const twoWaiting = [fruitingTomato('2027-07-01'), { ...fruitingTomato('2027-07-10'), id: 'two' }];

  it('asks about one plant and holds the rest', async () => {
    const context = await contextAt('2027-08-01', twoWaiting);
    const { candidates, held } = generateCandidates(context);

    expect(questionsIn(candidates)).toStrictEqual(['observe.confirm.harvest']);
    expect(held.map((one) => one.reason)).toContain(
      'one question about a plant is enough for one morning',
    );
  });

  it('asks about the plant that has been waiting longest', async () => {
    const context = await contextAt('2027-08-01', twoWaiting);
    const question = generateCandidates(context).candidates.find((one) =>
      isStageObservation(one.template_id),
    );
    expect(question?.planting_id).toBe('tomato');
  });

  it('reaches the next plant the next morning, once the first is carrying a question', async () => {
    const first = await contextAt('2027-08-01', twoWaiting);
    const asked = generateCandidates(first).candidates.find((one) =>
      isStageObservation(one.template_id),
    );
    const open: Task = synthesise(asked!, first.at, METRIC_UNITS);

    const next = await contextAt('2027-08-02', twoWaiting, { openTasks: [open] });
    const second = generateCandidates(next).candidates.find((one) =>
      isStageObservation(one.template_id),
    );
    expect(second?.planting_id).toBe('two');
  });
});

describe('a question and a confirmation about one plant', () => {
  it('mint different identifiers on the same day', async () => {
    // Both rules are in the `observe.confirm` family and both speak for one
    // plant, so without a variant they would mint the same candidate
    // identifier and the day would draw one of them.
    const plant = fruitingTomato('2027-07-01');
    const missed = await contextAt('2027-08-01', [plant]);
    const water = generateCandidates(missed).candidates.find(
      (one) => one.family === 'water.outdoor',
    );
    const closed: Task = {
      ...synthesise(water!, missed.at, METRIC_UNITS),
      window_end: new Date('2027-07-30T00:00:00.000Z'),
    };

    const context = await contextAt('2027-08-01', [plant], { unanswered: [closed] });
    const { candidates } = generateCandidates(context);
    const asked = candidates.filter((one) => one.family === 'observe.confirm');

    expect(asked).toHaveLength(2);
    expect(new Set(asked.map((one) => one.id)).size).toBe(2);
  });
});

describe('the question against the volume cap', () => {
  it('outranks routine care, because a plant nobody has looked at stops for the season', async () => {
    // The cap is three tasks into one space in a day. The question sits at
    // urgency 3 with the closing windows rather than at the family's own 2, so
    // a watering job is what the cap drops.
    const context = await contextAt('2027-08-01', [fruitingTomato('2027-07-01')]);
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);

    expect(validated.map((one) => one.template_id)).toContain('observe.confirm.harvest');
  });
});
