import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Task } from '@trellis/domain';
import { familyOf, harvestTakesTheWholePlant } from '@trellis/task-engine';

import type { Season } from './season';

/**
 * Whether the job on the surface is one the gardener can say was the last of it.
 *
 * The captain settled the shape on 20 August 2026: an answer on the harvest card
 * ends the planting, and nothing new is drawn to hold it. So the question this
 * answers is narrow. It is offered on a harvest job and on nothing else, because
 * a harvest is the only job that is about taking the crop, and it is offered
 * only where the crop's own record says the harvest is picked again and again.
 *
 * **Where the record already answers, nobody is asked.** A radish is
 * `lift_whole` and a lettuce head is `single_cut`, so the first completed
 * harvest ends the plant on its own and a control offering to end it again would
 * be the product asking a question it has already answered. That reading is the
 * engine's `harvestTakesTheWholePlant`, so the control and the automatic ending
 * cannot disagree about which crops are which.
 *
 * **The words are the gardener's rather than the schema's.** "That was the last
 * of it" is what somebody says standing over a bed; `successive_pick` is what
 * the catalogue calls it. See `LAST_OF_IT` in `day/copy.ts`.
 *
 * Pure, and no React in it, which is the split every surface in this app keeps:
 * `day/use-answering.ts` files the answer and the two footers draw the control.
 */

/**
 * Whether this job should offer the answer that ends the plant.
 *
 * A job that names no plant is never one, which rules out every space-wide job
 * and every question. A crop the season holds no record for is never one either,
 * because the record is the whole basis of the decision and guessing without it
 * would be the product inventing what the crop does.
 *
 * @param task - The job on the surface, or null where it has none.
 * @param season - The season as it is drawn, which holds the plants and records.
 * @returns True where the gardener can say that was the last of it.
 */
export function offersTheLastOfIt(task: Task | null, season: Season | null): boolean {
  if (task === null || season === null) return false;
  // The family is read off the template the job was written from, which is the
  // one place a released task carries it; see `familyOf`.
  if (familyOf(task.template_id) !== 'harvest') return false;
  const crop = cropBehind(task, season);
  return crop !== null && !harvestTakesTheWholePlant(crop);
}

/** The curated record behind the plant a job names, or null where there is none. */
function cropBehind(task: Task, season: Season): CropRecord | null {
  const planting = season.spaces
    .flatMap((space) => space.plantings)
    .find((one) => one.id === task.planting_id);
  return (planting === undefined ? undefined : season.crops.get(planting.crop_slug)) ?? null;
}
