import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, Planting, Task } from '@trellis/domain';
import { jobMovesThePlant } from '@trellis/task-engine';

import type { Season } from './season';

/**
 * Whether the job on the surface is one that puts the plant somewhere else.
 *
 * The captain's instruction of 24 August 2026: a card that calls for a move
 * offers the move. Which families call for one is `MOVES_THE_PLANT_BY_FAMILY` in
 * `@trellis/domain`, read here through the engine's own `jobMovesThePlant` so
 * the phone and the season simulator cannot come to disagree about which cards
 * those are.
 *
 * A job that names no plant is never one, which rules out every space-wide job
 * and every question, and a plant the season no longer holds is never one
 * either: there is nothing to move and nothing to move it into.
 *
 * **A crop the season holds no record for is never one either**, which is the
 * answer `offersTheLastOfIt` gives to the same absence and for the same reason.
 * The record is what names the plant on the question and what judges whether a
 * container could take it, so without it the screen could neither ask honestly
 * nor suggest anything. That is a different thing from no container suiting the
 * crop, which is a real judgement the screen states and then steps out of.
 *
 * Pure, and no React in it, which is the split every surface in this app keeps:
 * `garden/move.ts` decides the screen and `screens/move-screen.tsx` draws it.
 */

/** The plant a job is about, the space holding it and the crop behind it. */
export interface MoveSubject {
  /** The space, which is where the containers are. */
  readonly space: GardenSpace;
  /** The plant being moved. */
  readonly planting: Planting;
  /** The curated record behind the crop, which is what judges a container. */
  readonly crop: CropRecord;
  /** The crop in the gardener's own words, which the question names. */
  readonly plantName: string;
}

/**
 * What this job would move, or null where it moves nothing.
 *
 * One answer rather than a boolean and a second lookup, because every caller
 * that wants to know whether the control is drawn also wants the plant behind
 * it, and two readings of one job would be two chances to name a different one.
 *
 * @param task - The job on the surface, or null where it has none.
 * @param season - The season as it is drawn, which holds the plants and records.
 * @returns The subject, or null where nothing moves.
 */
export function moveOfferedBy(task: Task | null, season: Season | null): MoveSubject | null {
  if (task === null || season === null) return null;
  if (!jobMovesThePlant(task.template_id)) return null;
  return subjectOf(task, season);
}

/** The plant a job names, with the space and record around it. */
function subjectOf(task: Task, season: Season): MoveSubject | null {
  for (const space of season.spaces) {
    const planting = space.plantings.find((one) => one.id === task.planting_id);
    if (planting === undefined) continue;
    const crop = season.crops.get(planting.crop_slug);
    if (crop === undefined) return null;
    return { space, planting, crop, plantName: crop.common_name.toLowerCase() };
  }
  return null;
}
