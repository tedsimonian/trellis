import type { GardenSpace, TaskCandidate, TaskFamily } from '@trellis/domain';
import { watersThePlant } from '@trellis/domain';
import { plantingAfterWatering } from '@trellis/task-engine';

import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../record/answers';

/**
 * The gardener watering a plant, and the plant remembering it.
 *
 * Watering is the largest family in the product and its whole "already done"
 * check was dead on the device until 21 August 2026. `waterOutdoorHold` holds
 * the card back while the plant was watered fewer days ago than its own stage's
 * `task_cadence_days`, and `ruleWaterGreenhouse` does the same under glass. Both
 * read `planting.last_watered_on`, and none of the five bridges `app.tsx`
 * mounted wrote it, so it stayed `undefined` for the life of the app and neither
 * hold could ever fire.
 *
 * Measured on the app's own bridges rather than on the engine in a vacuum: a
 * bush bean walked alone outdoors from 15 April to 31 August with every card
 * answered Done was handed 58 watering cards, 24 of them on the morning after
 * one was answered, on a record that asks for water every three days. An
 * aubergine under glass over the whole recording was handed 214. Of the four
 * crops the shortlist offers a Minneapolis gardener on an hour-plus week, 41 of
 * 297 cards were this.
 *
 * **Written to the one plant the card named, and read back across the bed.**
 * A watering card asks for a depth of water over a container, so it speaks for
 * every plant of that crop standing in it; `lastWateredAcross` in the engine is
 * the reading and `JOB_SUBJECT_BY_FAMILY` is what says the job has that grain.
 * Writing the named plant is enough, and a batch sown into the same bed a week
 * later reads what the bed already carries without anything reaching forward.
 * That is the shape `season/shaded.ts` beside this one already takes.
 *
 * **Two differences from `season/once.ts`, which is otherwise this file's
 * twin.**
 *
 * The latest answer wins rather than the first. A stake going in is one act and
 * a replayed log must not move the day it was recorded on; watering is a thing
 * that happens again, and the field answers "how long has it been", so a later
 * watering is a new answer to that question. `withWatering` in the domain is
 * where that is held, and it is forward-only so an answer given late about a day
 * already passed cannot pull the record backwards.
 *
 * And the day kept is the day the gardener says they watered rather than the day
 * they answered, which is the same reading every other fold in this folder takes
 * and the same day `plantings.last_watered_on` holds: the answer travels to the
 * account through `garden/edits.ts` as the day the gardener gave, and comes back
 * as itself on the next handset. See
 * `0031_what_the_gardener_did_on_the_day.sql`.
 *
 * Pure, and no React in it, which is the split every rule in this app keeps.
 * `season/use-watered.ts` is the wiring and `use-season.tsx` holds the result.
 */

/** One watering the answer log says happened, and the plant it was about. */
export interface Watering {
  /** The space the plant stands in, which is what the fold walks. */
  readonly spaceId: string;
  /** The one plant the card named, and never the whole bed it spoke for. */
  readonly plantingId: string;
  /**
   * Which kind of watering it was, carried rather than assumed.
   *
   * Read back by `plantingAfterWatering`, so the engine's own move is what gates
   * the write and this file never has to name a family it did not see. Under
   * glass and on a windowsill are different families for a real reason: what can
   * satisfy the job differs, and rain reaches neither.
   */
  readonly family: TaskFamily;
  /**
   * The day the plant got water, as `YYYY-MM-DD`.
   *
   * The gardener's own answer and never the day they gave it, which is the same
   * reading `season/worked.ts` takes: a job answered after its window has closed
   * is asked which day the work happened on. See `day/completion.ts`.
   */
  readonly on: string;
}

/** What one answered job says about a plant's last drink, or null where nothing. */
function wateringBehind(candidate: TaskCandidate | undefined, on: string): Watering | null {
  // Three guards rather than one expression, because a job the plan no longer
  // offers, a job about no plant at all and a job that is not a watering are
  // three different reasons to record nothing.
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, planting_id: plantingId, family } = candidate;
  if (plantingId === null) return null;
  if (!watersThePlant(family)) return null;
  return { spaceId, plantingId, family, on };
}

/**
 * Every watering the gardener's answers say happened.
 *
 * `WATERS_THE_PLANT_BY_FAMILY` is read here as well as inside
 * `plantingAfterWatering`, and that is a second reader rather than a second
 * answer: the table is the one declaration and the engine's move still refuses
 * anything this let through by mistake. Reading it here is what keeps a picking
 * answer from walking the whole garden to write nothing.
 *
 * Only the standing answer for each job counts, which is what `completions`
 * already returns: a job answered Done and then declined is a job the gardener
 * took back, and the plant did not get water.
 *
 * @param season - The season as it is drawn.
 * @param log - Everything the gardener has answered.
 * @returns One entry per answered watering, oldest first.
 */
export function wateringsFrom(season: Season, log: AnswerLog): readonly Watering[] {
  const byId = candidatesById(season);
  const watered: Watering[] = [];
  for (const completion of completions(log)) {
    const watering = wateringBehind(byId.get(completion.taskId), completion.effectiveOn);
    if (watering !== null) watered.push(watering);
  }
  return watered;
}

/**
 * One space, with this watering written on the one plant it was about.
 *
 * @param space - The space as it stands.
 * @param watering - What the gardener watered, and when.
 * @returns The space, or exactly the one that came in.
 */
function wateredSpace(space: GardenSpace, watering: Watering): GardenSpace {
  if (space.id !== watering.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === watering.plantingId
      ? plantingAfterWatering(planting, watering.family, watering.on)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/**
 * The stored season with the day each plant was last watered on it.
 *
 * The wire and not the drawn season, for the reason every other fold in this
 * folder is on the wire: the wire is what is written back to the device, and
 * rebuilding one shape from the other is how the drawn season and the stored one
 * come to disagree.
 *
 * The same object back where nothing moved, which is what stops a rebuild and a
 * write firing on an answer that changed nothing. Replaying a log of a hundred
 * waterings lands on the latest day and hands the same season back on every one
 * of the ninety-nine before it, because `withWatering` only ever moves forward.
 *
 * @param wire - The season as it is stored.
 * @param waterings - What the answer log said, from `wateringsFrom`.
 * @returns The season, with each plant's last drink on it.
 */
export function withWaterings(
  wire: WireSeededSeason,
  waterings: readonly Watering[],
): WireSeededSeason {
  return waterings.reduce<WireSeededSeason>((carried, watering) => {
    const spaces = carried.spaces.map((space) => wateredSpace(space, watering));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
