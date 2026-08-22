import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, Planting, TaskCandidate, TaskFamily } from '@trellis/domain';
import {
  plantingAfterCompletedTask,
  plantingAfterHardeningDay,
  plantingAfterHarvest,
  plantingsHardeningOff,
  type HarvestAnswer,
} from '@trellis/task-engine';

import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../record/answers';

/**
 * A gardener doing the work, and what the work does to the plant.
 *
 * The third of the three ways a curated record lets a planting move, and the
 * last one to reach the device. `season/sown.ts` reads a completed sowing, but
 * only as the bridge that puts a `planned` planting into the ground;
 * `season/observed.ts` reads what the gardener saw; and nothing at all read a
 * completed job for a planting that was already growing. Nine of the thirty-five
 * curated records gate `vegetative` on a completed `transplant`, so aubergine,
 * basil, broccoli, cabbage, cauliflower, celosia, cherry tomato, kale and sweet
 * pepper had the planting-out job released every morning of its window,
 * answered every morning, filed in the diary every morning, and stood at
 * `seedling` until the season ended.
 *
 * **Three things a job can settle, and they are separate facts about the
 * plant.** A completed job of the family a stage is waiting for moves the plant
 * onto that stage, which is `plantingAfterCompletedTask`. A completed day of the
 * hardening-off run counts one day onto the plant, which is
 * `plantingAfterHardeningDay`. A completed harvest can be the end of the plant,
 * which is `plantingAfterHarvest`. All three live in the engine beside the rules
 * that raised the card, because the season simulator folds the same answers and
 * two readings of one rule drift the first time either is edited.
 *
 * **The end of a plant has two authors and this reads both.** Where the crop's
 * own record says the harvest takes the whole plant, the first completed harvest
 * ends it and nobody is asked: a radish is pulled up once. Where the crop is
 * picked again and again, only the gardener can know, so the harvest card
 * carries the answer and `Completion.lastOfIt` is what it writes. Until 20
 * August 2026 neither existed, and a radish that reached its harvest stage on 17
 * May was still being asked for on 12 August.
 *
 * **Which family may move a stage is the crop record's own business.** A stage
 * carrying `entry_condition: { kind: task_completed, family: X }` is the record
 * saying that completing a job of family X enters it, so there is no list of
 * movers here to fall out of step with the catalogue. What is deliberately not
 * read is a job that speaks for a different plant from the one it names: a
 * confirmation is answered Done to say the job underneath it did **not** happen,
 * and a succession sowing offers the next batch of a chain rather than anything
 * about the batch already growing. Neither family is named by any record's gate,
 * so neither can match, and the guard below would refuse it in any case.
 *
 * **The guard is the plant's own position, which is the whole of the
 * idempotence**, exactly as it is in `season/observed.ts`. Each advance is
 * applied only where the plant is still waiting on that job, so replaying the
 * whole log moves nothing twice, a stale list worked out from an earlier render
 * moves nothing again, and an answer about a gate the plant is already past is
 * ignored rather than pulling it backwards.
 *
 * **A hardening-off card speaks for every plant that goes out with it.** The
 * rule raises one card per crop per space and the least advanced plant speaks
 * for the group, so counting the day onto the named plant alone would leave the
 * plant beside it a day behind and the run would never finish.
 * `plantingsHardeningOff` in the engine is that grouping, read from the other
 * end, which is the shape `season/stocked.ts` already takes for a supply.
 *
 * Pure, and no React in it. `season/use-worked.ts` is the wiring and
 * `use-season.tsx` holds the result.
 */

/** One job the answer log says the gardener did, and the plant it was about. */
export interface WorkDone {
  /** The space the plant stands in, which is what the fold walks. */
  readonly spaceId: string;
  /** The plant the job names, which for a hardening-off card speaks for a group. */
  readonly plantingId: string;
  /** What kind of job it was, which is what a record's own gate is matched against. */
  readonly family: TaskFamily;
  /**
   * The day the work happened, as `YYYY-MM-DD`.
   *
   * The gardener's own answer and never the day they gave it, which is the same
   * reading `season/sown.ts` takes: a job answered after its window has closed
   * is asked which day the work happened on. See `day/completion.ts`.
   */
  readonly on: string;
  /**
   * What the gardener said beyond Done, which only a harvest job can carry.
   *
   * `the_usual` on every other answer, and it is not a default standing in for a
   * missing one: a gardener who presses Done on a harvest has said they picked
   * some, which is exactly what `the_usual` means. The crop record decides what
   * that does to the plant; see `plantingAfterHarvest`.
   */
  readonly answer: HarvestAnswer;
}

/** What one answered job says about a plant, or null where it names none. */
function workBehind(
  candidate: TaskCandidate | undefined,
  on: string,
  answer: HarvestAnswer,
): WorkDone | null {
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, planting_id: plantingId, family } = candidate;
  if (plantingId === null) return null;
  return { spaceId, plantingId, family, on, answer };
}

/**
 * The work the gardener's answers say they have done.
 *
 * In the order the answers were given, and never folded to one per plant: a
 * fortnight of hardening off is fourteen answers about one plant and every one
 * of them is a day of the run.
 *
 * A completion is resolved through the season's own released candidates rather
 * than by taking the job identifier apart, which is the reading `season/sown.ts`
 * already takes and for the same reason.
 *
 * Only the standing answer for each job counts, which is what `completions`
 * already returns: a job answered Done and then declined is a job the gardener
 * took back, and it does nothing to the plant.
 *
 * @param season - The season as it is drawn.
 * @param log - Everything the gardener has answered.
 * @returns One entry per answered job that names a plant, oldest first.
 */
export function workDoneFrom(season: Season, log: AnswerLog): readonly WorkDone[] {
  const byId = candidatesById(season);
  const done: WorkDone[] = [];
  for (const completion of completions(log)) {
    const answer: HarvestAnswer =
      completion.lastOfIt === true ? 'that_was_the_last_of_it' : 'the_usual';
    const work = workBehind(byId.get(completion.taskId), completion.effectiveOn, answer);
    if (work !== null) done.push(work);
  }
  return done;
}

/**
 * One space, with whichever of its plants one day of a hardening-off run moved.
 *
 * The group and not the named plant, because they go out together.
 *
 * @param space - The space as it stands.
 * @param crop - The curated record behind the crop the card names.
 * @param on - The day the plants were put out.
 * @returns The space, a day further into the run.
 */
function hardenedSpace(space: GardenSpace, crop: CropRecord, on: string): GardenSpace {
  const group = new Set(plantingsHardeningOff(space, crop).map((one) => one.id));
  const plantings = space.plantings.map((planting) =>
    group.has(planting.id) ? plantingAfterHardeningDay(planting, on) : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/**
 * One plant, moved onto the stage this job was what its record waited for.
 *
 * @param planting - The plant as it stands.
 * @param crop - The curated record behind it.
 * @param work - What the gardener did.
 * @returns The plant, at its new stage, or exactly as it was.
 */
function movedPlanting(planting: Planting, crop: CropRecord, work: WorkDone): Planting {
  if (planting.id !== work.plantingId) return planting;
  const moved = plantingAfterCompletedTask(crop, planting, work.family, work.on);
  return work.family === 'harvest' ? plantingAfterHarvest(crop, moved, work.answer) : moved;
}

/**
 * One space, with whatever this one job settled about the plants in it.
 *
 * A hardening-off day and a stage are two different facts, so the family decides
 * which of the two is written rather than both being attempted.
 *
 * @param space - The space as it stands.
 * @param crops - The curated record behind every crop, keyed by slug.
 * @param work - What the gardener did.
 * @returns The space.
 */
function workedSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  work: WorkDone,
): GardenSpace {
  if (space.id !== work.spaceId) return space;
  const named = space.plantings.find((planting) => planting.id === work.plantingId);
  const crop = named === undefined ? undefined : crops.get(named.crop_slug);
  if (crop === undefined) return space;
  if (work.family === 'harden_off') return hardenedSpace(space, crop, work.on);
  const plantings = space.plantings.map((planting) => movedPlanting(planting, crop, work));
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/**
 * The stored season with every job the gardener did applied, in the order given.
 *
 * One at a time rather than all at once, for the reason `withObservations` is:
 * two answers about one plant are two steps, and each of them re-reads the
 * plant's own position, so the order is what makes a season of answers
 * replayable.
 *
 * The wire and not the drawn season, for the reason `withSowings` is on the
 * wire: the wire is what is written back to the device, and rebuilding one shape
 * from the other is how the drawn season and the stored one come to disagree.
 *
 * The same object back where nothing moved, which is what stops a rebuild and a
 * write firing on an answer that moved nothing. That is the ordinary morning:
 * most jobs a gardener answers settle nothing about the plant at all.
 *
 * @param wire - The season as it is stored.
 * @param work - What the answer log said, from `workDoneFrom`.
 * @returns The season, with those plants where the work left them.
 */
export function withWorkDone(wire: WireSeededSeason, work: readonly WorkDone[]): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  return work.reduce<WireSeededSeason>((carried, one) => {
    const spaces = carried.spaces.map((space) => workedSpace(space, crops, one));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
