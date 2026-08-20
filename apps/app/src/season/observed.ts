import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, Planting, StageKey, TaskCandidate } from '@trellis/domain';
import { plantingAfterObservation, stageObservedBy } from '@trellis/task-engine';

import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../record/answers';

/**
 * A gardener saying what their plant looks like, and what it does to the plant.
 *
 * `packages/task-engine/src/stage.ts` walks a planting's spine as far as time
 * alone can carry it and names what stopped it. On all 35 curated records the
 * second stage is stopped by something only a person standing in the garden can
 * know, so until this file existed every planting reached its first stage and
 * stayed there: sixteen of the engine's nineteen rules were gated on a stage
 * that never moved. `observe.ts` in the engine is the rule that asks. This is
 * what the answer does.
 *
 * **It is the same bridge `season/sown.ts` is, one stage further along.** That
 * one joins `planned` to `active` when a sowing job is answered Done, and this
 * one moves a planting along its own spine when a question about the plant is
 * answered. Both read the append-only answer log, both fold into the wire the
 * device stores, and both are derived rather than accumulated.
 *
 * **The stage is read off the template that asked, never off the answer.** The
 * six templates that ask what a plant looks like are one per stage, and
 * `stageObservedBy` is the table read backwards. Taking the identifier apart
 * instead would work today and stop working the day a template is renamed.
 *
 * **The guard is the plant's own position, which is the whole of the
 * idempotence.** An advance is applied only where the planting is still waiting
 * on exactly that observation, so replaying the whole log moves nothing twice, a
 * stale list worked out from an earlier render moves nothing again, and an
 * answer about a stage the plant has already passed is ignored rather than
 * pulling it backwards.
 *
 * **The day is the day the gardener looked.** That is the day the stage was
 * entered, and every `elapsed_days` gate after it counts from there. See
 * `day/use-answering.ts` for why the product does not ask which morning the
 * shoots first showed.
 *
 * Pure, and no React in it. `season/use-observed.ts` is the wiring and
 * `use-season.tsx` holds the result.
 */

/** One planting the answer log says has reached a new stage. */
export interface Observation {
  /** The space it stands in, which is what the fold walks. */
  readonly spaceId: string;
  readonly plantingId: string;
  /** The stage the gardener's answer puts it into. */
  readonly stageKey: StageKey;
  /** The day they looked, as `YYYY-MM-DD`, which is the day the stage was entered. */
  readonly on: string;
}

/** What one answered question says about a plant, or null where it says nothing. */
function observationBehind(candidate: TaskCandidate | undefined, on: string): Observation | null {
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, planting_id: plantingId } = candidate;
  const stageKey = stageObservedBy(candidate.template_id);
  if (plantingId === null || stageKey === null) return null;
  return { spaceId, plantingId, stageKey, on };
}

/**
 * The plants the gardener's answers say have reached a new stage.
 *
 * In the order the answers were given, and never folded to one per planting: a
 * crop whose record asks four questions over a season is four advances, and each
 * of them is checked against the plant's own position when it is applied.
 *
 * A completion is resolved through the season's own released candidates rather
 * than by taking the job identifier apart, which is the reading `season/sown.ts`
 * already takes and for the same reason.
 *
 * Only the standing answer for each question counts, which is what `completions`
 * already returns.
 *
 * @param season - The season as it is drawn.
 * @param log - Everything the gardener has answered.
 * @returns One advance per answered question, oldest first.
 */
export function observationsFrom(season: Season, log: AnswerLog): readonly Observation[] {
  const byId = candidatesById(season);
  const seen: Observation[] = [];
  for (const completion of completions(log)) {
    const observation = observationBehind(byId.get(completion.taskId), completion.effectiveOn);
    if (observation !== null) seen.push(observation);
  }
  return seen;
}

/**
 * One planting, moved along if this answer is about it and it is still waiting.
 *
 * The move itself is `plantingAfterObservation` in the engine, beside the rule
 * that asked, because the season simulator folds the same answer and two
 * readings of one rule drift the first time either is edited. All this adds is
 * the crop a season might not be carrying.
 *
 * @param planting - The planting as it stands.
 * @param crop - The curated record behind it, or nothing where the season has none.
 * @param observation - What the answer said about it.
 * @returns The planting, at its new stage.
 */
function observedPlanting(
  planting: Planting,
  crop: CropRecord | undefined,
  observation: Observation,
): Planting {
  if (crop === undefined) return planting;
  return plantingAfterObservation(crop, planting, observation.stageKey, observation.on);
}

/** One space, with whichever of its plants this answer moved. */
function observedSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  observation: Observation,
): GardenSpace {
  if (space.id !== observation.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === observation.plantingId
      ? observedPlanting(planting, crops.get(planting.crop_slug), observation)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/**
 * The stored season with every answered question applied, in the order given.
 *
 * One at a time rather than all at once, because two answers about one plant are
 * two steps along its spine and the second is only legal once the first has been
 * taken. Each step re-reads the plant's own position, so the order is what makes
 * a season of answers replayable.
 *
 * The wire and not the drawn season, for the reason `withSowings` is on the
 * wire: the wire is what is written back to the device, and rebuilding one shape
 * from the other is how the drawn season and the stored one come to disagree.
 *
 * The same object back where nothing moved, which is what stops a rebuild and a
 * write firing on an answer that moved nothing.
 *
 * @param wire - The season as it is stored.
 * @param observations - What the answer log said, from `observationsFrom`.
 * @returns The season, with those plants at their new stages.
 */
export function withObservations(
  wire: WireSeededSeason,
  observations: readonly Observation[],
): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  return observations.reduce<WireSeededSeason>((carried, observation) => {
    const spaces = carried.spaces.map((space) => observedSpace(space, crops, observation));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
