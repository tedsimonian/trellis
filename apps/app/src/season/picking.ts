import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, Planting } from '@trellis/domain';
import {
  familyOf,
  plantingAfterFinished,
  plantingAfterMorePickingToCome,
  plantingAfterPickings,
} from '@trellis/task-engine';

import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { standingAnswers, type AnswerLog } from '../record/answers';

/**
 * What the gardener's picking answers say about whether a crop is still going.
 *
 * A crop picked again and again through one season has no ending the product can
 * work out on its own, so it asks; `voice-is-it-finished.html` is the whole of
 * that surface and `packages/task-engine/src/finished.ts` is the judgement
 * behind it. This is the bridge that carries the gardener's answers back to the
 * garden the judgement is made against, and without it the question is a card
 * nobody can answer: the run of empty-handed trips would never leave nought, the
 * gardener's *there is more to come* would be forgotten by the next morning, and
 * the plant would go on standing after they had said it was finished.
 *
 * **Three answers are read out of one log and none of them is new.** A picking
 * job answered *I did not* is the gardener saying they went out and there was
 * nothing to pick, which is the meaning `record/answers.ts` already gives that
 * answer. A picking job answered Done is one that found something. And the
 * question's own two answers are a completion with and without the flag
 * `day/last-of-it.ts` already puts on the one that ends a plant.
 *
 * **The settled figures travel, never the presses.** The run is folded out of
 * the whole log rather than incremented, so replaying it lands where a morning
 * at a time lands and an answer read twice costs nothing; that is the same rule
 * `season/worked.ts` keeps for the hardening-off count and the same rule
 * `set_planting_empty_handed_pickings` keeps in
 * `0038_when_a_crop_is_finished.sql`.
 *
 * Pure, and no React in it, which is the split every rule in this app keeps.
 * `season/use-picking.ts` is the wiring and `use-season.tsx` holds the result.
 */

/** What one plant's picking answers have settled, as the whole log states it. */
export interface PickingAnswers {
  /** The space the plant stands in, which is what the fold walks. */
  readonly spaceId: string;
  /** The plant, by the identifier the device knows it by. */
  readonly plantingId: string;
  /**
   * How many picking jobs in a row were answered *I did not*.
   *
   * In a row, so a picking that found something and the gardener saying there is
   * more to come both put it back to nought. Counted here rather than carried on
   * the plant, because the log is the record and the field is the copy of it a
   * scheduled pass can read.
   */
  readonly emptyHandedRun: number;
  /** The last day they said there was more to come, or null where they never have. */
  readonly moreToComeOn: string | null;
  /** True once they have said the crop is finished. */
  readonly finished: boolean;
}

/** What one standing answer says about the plant its job named. */
type PickingSays = 'empty_handed' | 'in_hand' | 'more_to_come' | 'finished';

/**
 * What one answered job says, or nothing where it says nothing about picking.
 *
 * The family is read off the template the job was written from, which is the one
 * place a released task carries it. A deferral says nothing at all, which is
 * what a deferral is: the gardener has not been out to look.
 *
 * @param templateId - The template the job was written from.
 * @param answer - Which of the four the gardener gave.
 * @param lastOfIt - True where the completion carried the flag that ends a plant.
 * @returns What it settles, or null.
 */
function saysWhat(
  templateId: string,
  answer: 'done' | 'declined' | 'not-today' | 'not-yet',
  lastOfIt: boolean,
): PickingSays | null {
  const family = familyOf(templateId);
  if (family === 'harvest') {
    if (answer === 'done') return 'in_hand';
    return answer === 'declined' ? 'empty_handed' : null;
  }
  if (family !== 'end_of_life' || answer !== 'done') return null;
  return lastOfIt ? 'finished' : 'more_to_come';
}

/** The running answer for one plant, before anything is written to it. */
interface Running {
  spaceId: string;
  plantingId: string;
  emptyHandedRun: number;
  moreToComeOn: string | null;
  finished: boolean;
}

/** The same answer with one more of the gardener's own on it. */
function carried(running: Running, says: PickingSays, on: string): void {
  if (says === 'empty_handed') running.emptyHandedRun += 1;
  if (says === 'in_hand') running.emptyHandedRun = 0;
  if (says === 'more_to_come') {
    running.emptyHandedRun = 0;
    // The furthest day, because the answers are walked oldest first and a later
    // one is the one that stands. `withMorePickingToCome` refuses a nearer day
    // anyway, so this and the domain cannot disagree.
    running.moreToComeOn = on;
  }
  if (says === 'finished') running.finished = true;
}

/**
 * What every plant's picking answers have settled, as the whole log states it.
 *
 * Only the standing answer for each job counts, which is what `standingAnswers`
 * returns: a picking answered *I did not* and then answered Done is a trip out
 * the gardener took back, and it settles nothing.
 *
 * @param season - The season as it is drawn.
 * @param log - Everything the gardener has answered.
 * @returns One entry per plant any picking answer named.
 */
export function pickingAnswersFrom(season: Season, log: AnswerLog): readonly PickingAnswers[] {
  const byId = candidatesById(season);
  const byPlanting = new Map<string, Running>();
  for (const record of standingAnswers(log)) {
    const candidate = byId.get(record.taskId);
    // The plant first, because a job the plan has lost and a job about no plant
    // are the same answer here: nothing can be settled about a plant nothing
    // names.
    const plantingId = candidate?.planting_id ?? null;
    if (candidate === undefined || plantingId === null) continue;
    const lastOfIt = record.answer === 'done' && record.lastOfIt === true;
    const says = saysWhat(candidate.template_id, record.answer, lastOfIt);
    if (says === null) continue;
    const running = byPlanting.get(plantingId) ?? {
      spaceId: candidate.garden_space_id,
      plantingId,
      emptyHandedRun: 0,
      moreToComeOn: null,
      finished: false,
    };
    carried(running, says, record.answeredOn);
    byPlanting.set(plantingId, running);
  }
  return [...byPlanting.values()];
}

/**
 * One plant with everything its picking answers settled written on it.
 *
 * The run, then the day, then the ending, which is the order they happened in
 * and the order the account is told in: a plant that is over still has a run and
 * a day behind it, and writing the ending first would leave the two figures
 * describing a plant that had already finished.
 *
 * @param planting - The plant as it stands.
 * @param answers - What its picking answers settled.
 * @param crop - The curated record behind it, which decides how it ended.
 * @returns The plant, or exactly the one that came in.
 */
function answeredPlanting(
  planting: Planting,
  answers: PickingAnswers,
  crop: CropRecord | undefined,
): Planting {
  let carried = plantingAfterPickings(planting, answers.emptyHandedRun);
  if (answers.moreToComeOn !== null) {
    carried = plantingAfterMorePickingToCome(carried, answers.moreToComeOn);
  }
  // A crop the season holds no record for cannot be ended, because whether the
  // plant reached its picking decides which of the two endings it takes and the
  // record is the only thing that can say. Nothing else about it is guessed at.
  if (answers.finished && crop !== undefined) carried = plantingAfterFinished(crop, carried);
  return carried;
}

/**
 * One space, with each of its plants carrying what its picking answers settled.
 *
 * @param space - The space as it stands.
 * @param answers - What the gardener answered about one plant.
 * @param crops - The curated records the season carries.
 * @returns The space, or exactly the one that came in.
 */
function pickedSpace(
  space: GardenSpace,
  answers: PickingAnswers,
  crops: ReadonlyMap<string, CropRecord>,
): GardenSpace {
  if (space.id !== answers.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === answers.plantingId
      ? answeredPlanting(planting, answers, crops.get(planting.crop_slug))
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/**
 * The stored season with every picking answer the gardener has given on it.
 *
 * The wire and not the drawn season, for the reason every other fold in this
 * folder is on the wire: the wire is what is written back to the device, and
 * rebuilding one shape from the other is how the drawn season and the stored one
 * come to disagree.
 *
 * The same object back where nothing moved, which is what stops a rebuild and a
 * write firing on an answer that settled nothing. That is the ordinary morning:
 * a garden with no picking job answered on it produces no entries at all.
 *
 * @param wire - The season as it is stored.
 * @param answers - What the answer log said, from `pickingAnswersFrom`.
 * @returns The season, with those answers on it.
 */
export function withPickingAnswers(
  wire: WireSeededSeason,
  answers: readonly PickingAnswers[],
): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  return answers.reduce<WireSeededSeason>((carried, one) => {
    const spaces = carried.spaces.map((space) => pickedSpace(space, one, crops));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
