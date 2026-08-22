import type { Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { seasonFromWire } from '../day/season';
import {
  SEEDED_SEASON,
  type WireCandidate,
  type WireSeededSeason,
} from '../generated/seeded-season';
import type { AnswerLog, AnswerRecord } from '../record/answers';
import { dayAt, gardenStandingAtHarvest, raisedGarden } from './season.test-helper';
import { withWorkDone, workDoneFrom } from './worked';

/**
 * A gardener finishing a job, and what the job does to the plant.
 *
 * `raisedGarden` in `season.test-helper.ts` is the fixture and says why the
 * committed season cannot be one: it opens in the middle of August on plants
 * already at `fruiting` and `vegetative`, so it offers no planting-out job and
 * no day of a hardening-off run at all.
 */

/** The moment the answer was heard, which nothing under test reads. */
const HEARD_AT = '2026-08-18T09:00:00.000Z';

/** The first day of the committed season, which every plan here is built from. */
const FIRST_DAY = dayAt(0);

/** The fourteen days both crops in this garden state, which is the whole run. */
const RUN_DAYS = 14;

/**
 * The first job of one family a plan offers.
 *
 * Read off the plan rather than typed, because the committed season and the
 * curated records behind it move together and an identifier written here would
 * go stale in silence.
 *
 * @param wire - The plan.
 * @param family - The family wanted.
 * @returns The job.
 * @throws {Error} When the plan offers none, which would make the claim vacuous.
 */
function firstJob(wire: WireSeededSeason, family: string): WireCandidate {
  const job = wire.days
    .flatMap((day) => day.released)
    .find((candidate) => candidate.family === family);
  if (job === undefined) throw new Error(`This plan offers no ${family} job.`);
  return job;
}

/**
 * The gardener saying they did it, on the day they did it.
 *
 * Answered rather than `AnswerRecord`, so that the one below can add a field to
 * it without the spread widening back to the whole union.
 */
function did(taskId: string, on: string): Extract<AnswerRecord, { answer: 'done' }> {
  return {
    answer: 'done',
    taskId,
    effectiveOn: on,
    answeredOn: on,
    occurredAt: HEARD_AT,
    source: 'just-now',
  };
}

/** The same answer, with the gardener saying that was the last of it. */
function didTheLastOfIt(taskId: string, on: string): AnswerRecord {
  return { ...did(taskId, on), lastOfIt: true };
}

/** One planting of a plan, wherever it stands. */
function plantingIn(wire: WireSeededSeason, plantingId: string): Planting {
  const planting = wire.spaces
    .flatMap((space) => space.plantings)
    .find((held) => held.id === plantingId);
  if (planting === undefined) throw new Error(`No planting ${plantingId}.`);
  return planting;
}

/** The garden with whatever the log says the gardener did folded into it. */
function worked(wire: WireSeededSeason, log: AnswerLog): WireSeededSeason {
  return withWorkDone(wire, workDoneFrom(seasonFromWire(wire), log));
}

/** A garden whose hardening-off run is behind it, so the plants may go in. */
const READY = raisedGarden(RUN_DAYS);

/** A garden that has not started its run, which is what a raised plant opens on. */
const NOT_HARDENED = raisedGarden(0);

describe('what the answer log says the gardener did', () => {
  it('reads the family and the plant off the job, and the day off the answer', () => {
    const job = firstJob(READY, 'transplant');

    const [done, ...rest] = workDoneFrom(seasonFromWire(READY), [did(job.id, FIRST_DAY)]);

    expect(rest).toHaveLength(0);
    expect(done?.plantingId).toBe(job.planting_id);
    expect(done?.spaceId).toBe(job.garden_space_id);
    expect(done?.family).toBe('transplant');
    expect(done?.on).toBe(FIRST_DAY);
  });

  it('says nothing about a job the season no longer holds', () => {
    expect(
      workDoneFrom(seasonFromWire(READY), [did('a job from another season', FIRST_DAY)]),
    ).toStrictEqual([]);
  });

  it('counts an answer taken back as no answer at all', () => {
    const job = firstJob(READY, 'transplant');
    const takenBack: AnswerLog = [
      did(job.id, FIRST_DAY),
      { answer: 'declined', taskId: job.id, answeredOn: FIRST_DAY, occurredAt: HEARD_AT },
    ];

    expect(workDoneFrom(seasonFromWire(READY), takenBack)).toStrictEqual([]);
  });
});

describe('the garden after the plants have gone in', () => {
  it('stands the plant on the stage its record says the job enters', () => {
    const job = firstJob(READY, 'transplant');
    const before = plantingIn(READY, job.planting_id ?? '');
    expect(before.current_stage_key).toBe('seedling');

    const after = plantingIn(worked(READY, [did(job.id, FIRST_DAY)]), job.planting_id ?? '');

    expect(after.current_stage_key).toBe('vegetative');
    expect(after.stage_entered_on).toBe(FIRST_DAY);
    // What the plant is and when it started are untouched: a plant that has been
    // moved is the same plant, started on the same day.
    expect(after.status).toBe(before.status);
    expect(after.started_on).toBe(before.started_on);
  });

  it('moves the plant the job names and no other', () => {
    const job = firstJob(READY, 'transplant');
    const others = READY.spaces
      .flatMap((space) => space.plantings)
      .filter((planting) => planting.id !== job.planting_id);
    expect(others.length).toBeGreaterThan(0);

    const moved = worked(READY, [did(job.id, FIRST_DAY)]);

    for (const planting of others) {
      expect(plantingIn(moved, planting.id).current_stage_key).toBe('seedling');
    }
  });

  it('moves nothing twice, however many times the log is read again', () => {
    const job = firstJob(READY, 'transplant');
    const log = [did(job.id, FIRST_DAY)];
    const once = worked(READY, log);

    expect(withWorkDone(once, workDoneFrom(seasonFromWire(READY), log))).toBe(once);
  });

  it('hands the same season back for a job that settles nothing about the plant', () => {
    // Most answers are this: a watering job is done and the plant stands exactly
    // where it stood. The same object back is what stops a rebuild and a device
    // write firing every morning.
    const watering = SEEDED_SEASON.days
      .flatMap((day) => day.released)
      .find((candidate) => candidate.family === 'water.outdoor');

    expect(worked(SEEDED_SEASON, [did(watering?.id ?? '', FIRST_DAY)])).toBe(SEEDED_SEASON);
  });
});

describe('the garden after a day of the hardening-off run', () => {
  it('counts the day onto the plant, and records the day it was', () => {
    const job = firstJob(NOT_HARDENED, 'harden_off');
    const after = plantingIn(worked(NOT_HARDENED, [did(job.id, FIRST_DAY)]), job.planting_id ?? '');

    expect(after.hardening_off_days_done).toBe(1);
    expect(after.last_hardened_off_on).toBe(FIRST_DAY);
    // A day of the run is not a stage. The plant is still waiting to go in.
    expect(after.current_stage_key).toBe('seedling');
  });

  it('counts it onto every plant the card spoke for', () => {
    // One card per crop per space, and the least advanced plant speaks for the
    // group. Counting the day onto the named plant alone would leave the plant
    // beside it a day behind and the run would never finish.
    const job = firstJob(NOT_HARDENED, 'harden_off');
    const named = plantingIn(NOT_HARDENED, job.planting_id ?? '');
    const together = NOT_HARDENED.spaces
      .flatMap((space) => space.plantings)
      .filter((planting) => planting.crop_slug === named.crop_slug);
    expect(together.length).toBeGreaterThan(0);

    const moved = worked(NOT_HARDENED, [did(job.id, FIRST_DAY)]);

    for (const planting of together) {
      expect(plantingIn(moved, planting.id).hardening_off_days_done).toBe(1);
    }
  });

  it('counts one day per day, however many times the log is read again', () => {
    const job = firstJob(NOT_HARDENED, 'harden_off');
    const log = [did(job.id, FIRST_DAY)];
    const once = worked(NOT_HARDENED, log);

    expect(withWorkDone(once, workDoneFrom(seasonFromWire(NOT_HARDENED), log))).toBe(once);
  });

  it('counts a second day when a second day was answered', () => {
    // The card's window is exactly one day, so the run is a card a morning. Two
    // mornings answered are two days of the run, which is the whole of what
    // could not happen before.
    const job = firstJob(NOT_HARDENED, 'harden_off');
    const tomorrow = NOT_HARDENED.days
      .find((day) => day.date === dayAt(1))
      ?.released.find(
        (candidate) =>
          candidate.family === 'harden_off' && candidate.planting_id === job.planting_id,
      );
    expect(tomorrow).toBeDefined();

    const twice = worked(NOT_HARDENED, [did(job.id, FIRST_DAY), did(tomorrow?.id ?? '', dayAt(1))]);

    expect(plantingIn(twice, job.planting_id ?? '').hardening_off_days_done).toBe(2);
    expect(plantingIn(twice, job.planting_id ?? '').last_hardened_off_on).toBe(dayAt(1));
  });
});

/** A garden holding one radish standing at the stage it is pulled from. */
const READY_TO_PULL = gardenStandingAtHarvest('radish');

describe('the garden after a harvest', () => {
  it('ends a radish at the first picking, because its record says one pull takes it', () => {
    const job = firstJob(READY_TO_PULL, 'harvest');
    expect(plantingIn(READY_TO_PULL, job.planting_id ?? '').status).toBe('active');

    const after = plantingIn(
      worked(READY_TO_PULL, [did(job.id, FIRST_DAY)]),
      job.planting_id ?? '',
    );

    // `lift_whole` on `data/crops/radish.yaml`. This is the seventeen cards over
    // 87 days walkthrough 5 measured, and nobody was asked anything.
    expect(after.status).toBe('harvested');
  });

  it('leaves a basil picking, because its record says it is cut again and again', () => {
    const job = firstJob(SEEDED_SEASON, 'harvest');
    const before = plantingIn(SEEDED_SEASON, job.planting_id ?? '');
    expect(before.crop_slug).toBe('basil');

    const after = plantingIn(worked(SEEDED_SEASON, [did(job.id, FIRST_DAY)]), before.id);

    expect(after.status).toBe('active');
  });

  it('ends that basil when the gardener says that was the last of it', () => {
    const job = firstJob(SEEDED_SEASON, 'harvest');

    const after = plantingIn(
      worked(SEEDED_SEASON, [didTheLastOfIt(job.id, FIRST_DAY)]),
      job.planting_id ?? '',
    );

    expect(after.status).toBe('harvested');
  });

  it('reads the answer off the log rather than off the job', () => {
    const job = firstJob(SEEDED_SEASON, 'harvest');
    const season = seasonFromWire(SEEDED_SEASON);

    expect(workDoneFrom(season, [did(job.id, FIRST_DAY)])[0]?.answer).toBe('the_usual');
    expect(workDoneFrom(season, [didTheLastOfIt(job.id, FIRST_DAY)])[0]?.answer).toBe(
      'that_was_the_last_of_it',
    );
  });

  it('ends a plant once, however many times the log is read again', () => {
    const job = firstJob(READY_TO_PULL, 'harvest');
    const log = [did(job.id, FIRST_DAY)];
    const once = worked(READY_TO_PULL, log);

    expect(withWorkDone(once, workDoneFrom(seasonFromWire(READY_TO_PULL), log))).toBe(once);
  });
});
