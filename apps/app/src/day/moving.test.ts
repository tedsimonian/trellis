import type { Task } from '@trellis/domain';
import { synthesise } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { SEEDED_SEASON } from '../generated/seeded-season';

import { moveOfferedBy } from './moving';
import { seasonFromWire, type Season } from './season';
import { METRIC } from './season.test-helper';

/**
 * Which jobs offer to put the plant somewhere else.
 *
 * The narrow half of a move. Which families ask is the engine's own table and
 * `packages/task-engine/src/move.test.ts` holds it; what is proved here is the
 * other side of the same question, which is that a card of any other family
 * offers nothing at all, and that a job the season cannot resolve to a plant and
 * a curated record offers nothing rather than a guess.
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

/** The same job, written from another template so its family changes. */
function writtenFrom(job: Task, templateId: string): Task {
  return { ...job, template_id: templateId };
}

describe('the job that offers a move', () => {
  it('offers one on a job whose own act is putting the plant somewhere else', () => {
    const move = writtenFrom(jobOf('water.outdoor'), 'transplant.plant_out');
    const subject = moveOfferedBy(move, SEASON);

    expect(subject).not.toBeNull();
    expect(subject?.planting.id).toBe(move.planting_id);
    // The space holding the plant, because that is where the containers are.
    expect(subject?.space.plantings.some((one) => one.id === move.planting_id)).toBe(true);
    // The crop in the gardener's own words, which the question names.
    expect(subject?.plantName).toBe(subject?.crop.common_name.toLowerCase());
  });

  it('offers one on a graft, which is the other end of the same act', () => {
    const graft = writtenFrom(jobOf('water.outdoor'), 'graft.onto_rootstock');

    expect(moveOfferedBy(graft, SEASON)).not.toBeNull();
  });

  it('offers nothing on a job that moves no plant', () => {
    expect(moveOfferedBy(jobOf('water.outdoor'), SEASON)).toBeNull();
    expect(moveOfferedBy(jobOf('harvest'), SEASON)).toBeNull();
  });

  it('says nothing when there is no job, or no season yet', () => {
    expect(moveOfferedBy(null, SEASON)).toBeNull();
    expect(moveOfferedBy(jobOf('water.outdoor'), null)).toBeNull();
  });

  it('offers nothing on a job naming a plant this season does not hold', () => {
    // There is nothing to move and nowhere to move it into, so the control is
    // not drawn rather than opening a screen that could ask nothing honest.
    const nowhere: Task = {
      ...writtenFrom(jobOf('water.outdoor'), 'transplant.plant_out'),
      planting_id: 'a plant from another garden',
    };

    expect(moveOfferedBy(nowhere, SEASON)).toBeNull();
  });
});
