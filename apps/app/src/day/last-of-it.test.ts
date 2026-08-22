import { synthesise } from '@trellis/task-engine';
import type { Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { SEEDED_SEASON } from '../generated/seeded-season';

import { offersTheLastOfIt } from './last-of-it';
import { seasonFromWire, type Season } from './season';
import { METRIC } from './season.test-helper';

/**
 * Which jobs carry the answer that ends a plant.
 *
 * The narrow half of the ending. A crop whose own record says one picking takes
 * the whole plant is never asked, because the product would be asking a question
 * it has already answered; a crop picked again and again is asked, because no
 * figure in any record can say when a particular plant has stopped.
 *
 * Against the committed season and the curated records behind it, so a
 * re-curated catalogue moves these cases with it.
 */

/** The season the app opens on, in the shape every surface reads. */
const SEASON: Season = seasonFromWire(SEEDED_SEASON);

/** The day a job is written out at, which none of these cases turns on. */
const AT = new Date('2026-09-25T00:00:00.000Z');

/**
 * The first job of one family the committed plan offers, as a released task.
 *
 * Read off the plan rather than typed, because the three files behind the
 * committed season move together and an identifier written down here would go
 * stale in silence.
 *
 * @param family - The family wanted.
 * @returns The job.
 * @throws {Error} When the plan offers none, which would make the claim vacuous.
 */
function jobOf(family: string): Task {
  const candidate = SEASON.days
    .flatMap((day) => day.released)
    .find((released) => released.family === family);
  if (candidate === undefined) throw new Error(`This plan offers no ${family} job.`);
  return synthesise(candidate, AT, METRIC);
}

/** The same job, moved onto a different plant so the crop behind it changes. */
function about(job: Task, plantingId: string): Task {
  return { ...job, planting_id: plantingId };
}

/** The identifier of the first plant of one crop the committed garden holds. */
function plantOf(cropSlug: string): string {
  const planting = SEASON.spaces
    .flatMap((space) => space.plantings)
    .find((one) => one.crop_slug === cropSlug);
  if (planting === undefined) throw new Error(`This garden plants no ${cropSlug}.`);
  return planting.id;
}

describe('the answer that ends a plant', () => {
  it('is offered on a harvest job for a crop that is cut again and again', () => {
    const harvest = jobOf('harvest');

    // The committed garden's harvest job is the basil's, and basil is
    // `cut_and_come_again`: the plant regrows for several more cuts, so only the
    // gardener can say when there will be no more.
    expect(offersTheLastOfIt(harvest, SEASON)).toBe(true);
  });

  it('is not offered where the record already says one picking takes the plant', () => {
    const harvest = about(jobOf('harvest'), plantOf('radish'));

    // Radish is `lift_whole`. Asking would be the product asking a question its
    // own data has answered, and the first completed harvest ends it anyway.
    expect(offersTheLastOfIt(harvest, SEASON)).toBe(false);
  });

  it('is not offered on any job that is not a harvest', () => {
    expect(offersTheLastOfIt(jobOf('water.outdoor'), SEASON)).toBe(false);
  });

  it('says nothing when there is no job, or no season yet', () => {
    expect(offersTheLastOfIt(null, SEASON)).toBe(false);
    expect(offersTheLastOfIt(jobOf('harvest'), null)).toBe(false);
  });

  it('refuses a job naming a plant this season does not hold', () => {
    // The record is the whole basis of the decision, so a plant nothing can name
    // gets no control rather than a guess about what its crop does.
    expect(offersTheLastOfIt(about(jobOf('harvest'), 'a plant from another garden'), SEASON)).toBe(
      false,
    );
  });
});
