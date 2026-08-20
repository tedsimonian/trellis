import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { plantingAfterCompletedTask, standingOn } from './stage.js';
import { planting, realCrops } from './fixtures.test-helper.js';

/**
 * A job the gardener finished moving the plant it was about.
 *
 * The third entry-condition kind and the last one to get a reader. Nine of the
 * thirty-five curated records gate `vegetative` on a completed `transplant`, and
 * nothing anywhere read one: the walkthrough of 20 August 2026 released the
 * planting-out job thirteen times in a greenhouse, had it answered thirteen
 * times, and found basil still at `seedling` on day 120.
 *
 * Against the real curated spines rather than invented ones, because the claim
 * is about what the catalogue publishes. The list of nine is derived from the
 * catalogue below rather than typed, so a record that gains or loses a
 * transplant gate fails here instead of drifting in silence.
 */

const crops = await realCrops();

/** The nine records whose spine waits on a completed planting-out job. */
const GATED_ON_A_TRANSPLANT = [...crops.values()].filter((crop) =>
  crop.stages.some(
    (stage) =>
      stage.entry_condition.kind === 'task_completed' &&
      stage.entry_condition.family === 'transplant',
  ),
);

/** One record by slug, refused loudly rather than skipped. */
function record(slug: string): CropRecord {
  const held = crops.get(slug);
  if (held === undefined) throw new Error(`The ${slug} record is missing.`);
  return held;
}

const basil = record('basil');
const radish = record('radish');

/**
 * The stage a crop's record says a plant waits at to be planted out.
 *
 * Read off the spine rather than assumed to be `seedling`, which is the same
 * reading `stageBeforePlantingOut` makes in the generator.
 */
function waitingStage(crop: CropRecord): string {
  const at = crop.stages.findIndex(
    (stage) =>
      stage.entry_condition.kind === 'task_completed' &&
      stage.entry_condition.family === 'transplant',
  );
  return crop.stages[at - 1]?.stage_key ?? '';
}

/** One plant of a crop, raised and standing where its record says it waits. */
function raised(crop: CropRecord, on = '2027-04-20'): Planting {
  return planting({
    id: `p-${crop.slug}`,
    crop_slug: crop.slug,
    status: 'active',
    source: 'seed',
    raised_under_cover: true,
    current_stage_key: waitingStage(crop) as Planting['current_stage_key'],
    stage_entered_on: on,
  });
}

describe('a completed planting-out job', () => {
  it('moves every one of the twenty-one crops whose record waits on it', () => {
    // The whole finding, stated as the catalogue states it. Nine records when
    // this was written, and each of them stood at the stage before `vegetative`
    // for the whole season. Twelve more joined them on 21 August 2026: finding
    // 1 of MVP walkthrough 7 found eleven crops that were hardened off and
    // gated their next stage on a look or a count of days, so the fortnight of
    // hardening off had nothing to lead to, and a twelfth that stated a
    // hardening-off period no stage asked for.
    expect(GATED_ON_A_TRANSPLANT.length).toBe(21);

    for (const crop of GATED_ON_A_TRANSPLANT) {
      const before = raised(crop);
      const after = plantingAfterCompletedTask(crop, before, 'transplant', '2027-05-05');

      expect([crop.slug, after.current_stage_key]).toStrictEqual([crop.slug, 'vegetative']);
      expect(after.stage_entered_on).toBe('2027-05-05');
    }
  });

  it('carries the plant on past the stage it opened, by the record s own arithmetic', () => {
    // Basil is the one crop whose last stage is reached by time alone, so it is
    // where the second half of the claim can be measured: reaching `vegetative`
    // starts the 42 days its record counts to `harvest`.
    const moved = plantingAfterCompletedTask(basil, raised(basil), 'transplant', '2027-05-03');

    expect(standingOn(basil, moved, '2027-06-13').stageKey).toBe('vegetative');
    expect(standingOn(basil, moved, '2027-06-14').stageKey).toBe('harvest');
  });

  it('takes the day the work happened and not the day it was answered', () => {
    // A job answered after its window closed carries the day the gardener says
    // they did it, and every `elapsed_days` gate after the stage counts from
    // there. See `day/completion.ts`.
    const late = plantingAfterCompletedTask(basil, raised(basil), 'transplant', '2027-04-30');

    expect(late.stage_entered_on).toBe('2027-04-30');
    expect(standingOn(basil, late, '2027-06-11').stageKey).toBe('harvest');
  });
});

describe('what a completed job leaves alone', () => {
  it('moves nothing for a job of a family the record names no gate for', () => {
    const before = raised(basil);

    expect(plantingAfterCompletedTask(basil, before, 'water.outdoor', '2027-05-05')).toBe(before);
    expect(plantingAfterCompletedTask(basil, before, 'harden_off', '2027-05-05')).toBe(before);
    expect(plantingAfterCompletedTask(basil, before, 'pot_on', '2027-05-05')).toBe(before);
  });

  it('moves nothing for a confirmation, which says the job did not happen', () => {
    // Answering a confirmation Done is the gardener saying "no, and I will not"
    // about the job underneath it. No record gates a stage on the family, and
    // nothing here follows `subject_task_id` to the job it asks about.
    const before = raised(basil);

    expect(plantingAfterCompletedTask(basil, before, 'observe.confirm', '2027-05-05')).toBe(before);
  });

  it('moves nothing for a succession sowing, which speaks for the next batch', () => {
    const before = raised(basil);

    expect(plantingAfterCompletedTask(basil, before, 'sow.succession', '2027-05-05')).toBe(before);
  });

  it('leaves a planting nobody has started where it stands, which is the sowing bridge s half', () => {
    // `season/sown.ts` owns the `planned` half and does more than move a stage:
    // it writes the status, the day the plant started and where the seed went.
    const chosen = planting({
      id: 'p',
      crop_slug: 'basil',
      status: 'planned',
      current_stage_key: 'sown',
      stage_entered_on: '2027-04-20',
    });

    expect(plantingAfterCompletedTask(basil, chosen, 'sow.indoor', '2027-05-05')).toBe(chosen);
    expect(plantingAfterCompletedTask(basil, chosen, 'transplant', '2027-05-05')).toBe(chosen);
  });

  it('leaves a plant waiting on a look exactly where it is', () => {
    // Radish waits on an observation at every gate, so no job can move it and
    // the reader has to say so rather than taking the next stage anyway.
    const sown = planting({
      id: 'p',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'sown',
      stage_entered_on: '2027-04-20',
    });

    expect(plantingAfterCompletedTask(radish, sown, 'transplant', '2027-05-05')).toBe(sown);
  });

  it('moves nothing twice, however many times the log is read again', () => {
    const once = plantingAfterCompletedTask(basil, raised(basil), 'transplant', '2027-05-03');
    const twice = plantingAfterCompletedTask(basil, once, 'transplant', '2027-05-03');

    expect(twice).toBe(once);
  });

  it('never pulls a plant back to a stage it has already passed', () => {
    // A plant a fortnight past `vegetative` is offered the same job again by a
    // stale list worked out from an earlier render. The guard is the plant's own
    // position, so it stays where it is.
    const moved = plantingAfterCompletedTask(basil, raised(basil), 'transplant', '2027-05-03');
    const later = {
      ...moved,
      current_stage_key: 'harvest' as const,
      stage_entered_on: '2027-06-14',
    };

    expect(plantingAfterCompletedTask(basil, later, 'transplant', '2027-06-20')).toBe(later);
  });
});
