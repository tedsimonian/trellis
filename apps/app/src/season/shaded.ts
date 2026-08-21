import type { GardenSpace, TaskCandidate, TaskFamily } from '@trellis/domain';
import { lastUsableDate, putsShadeUp } from '@trellis/domain';
import { plantingAfterShading } from '@trellis/task-engine';

import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../record/answers';

/**
 * The gardener shading a bed, and the bed remembering how long the shade is up.
 *
 * `ruleHeatProtect` asks for one sheet of shade cloth over a crop for a run of
 * hot days, and until 21 August 2026 nothing in the product recorded that it
 * went up. The card was raised again the next morning and the morning after: on
 * the 2027 Minneapolis season one radish batch was handed twenty-three cards in
 * its life and eighteen of them were that one sentence, and under the day's
 * four-card cap each one displaced a picking.
 *
 * **Two differences from `season/watered.ts`, which is otherwise this file's
 * twin.**
 *
 * The day recorded is the card's own last usable day rather than the day the
 * gardener answered. A watering answers "how long has it been" and a shade cloth
 * answers "how long is it up for", and the card already carries that: its window
 * runs to the last day the forecast had this crop above its own onset
 * temperature. See `shade_up_until` in the domain.
 *
 * And it is written to the one plant the card named rather than to every plant
 * the card spoke for. The cloth is one sheet over one bed, so the engine reads
 * the day across the crop's whole group in the container; writing it to the
 * named plant is enough and a batch sown under a cloth that is already up is
 * covered by it without anything reaching forward.
 *
 * Pure, and no React in it, which is the split every rule in this app keeps.
 * `season/use-shaded.ts` is the wiring and `use-season.tsx` holds the result.
 */

/** One shade cloth the answer log says went up, and the plant the card named. */
export interface Shading {
  /** The space the plants stand in, which is what the fold walks. */
  readonly spaceId: string;
  /** The plant the card named, which is where the day is written. */
  readonly plantingId: string;
  /**
   * Which family put the shade up, carried rather than assumed.
   *
   * Read back by `plantingAfterShading`, so the engine's own move is what gates
   * the write and this file never has to name a family it did not see.
   */
  readonly family: TaskFamily;
  /** The last day the shade is up for, as `YYYY-MM-DD`. */
  readonly until: string;
}

/** What one answered job says about shade over a bed, or null where nothing. */
function shadingBehind(candidate: TaskCandidate | undefined): Shading | null {
  // Three guards rather than one expression, because a job the plan no longer
  // offers, a job about no plant at all and a job that puts no shade up are
  // three different reasons to record nothing.
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, planting_id: plantingId, family } = candidate;
  if (plantingId === null) return null;
  if (!putsShadeUp(family)) return null;
  return { spaceId, plantingId, family, until: lastUsableDate(candidate) };
}

/**
 * Every shade cloth the gardener's answers say went up.
 *
 * Only the standing answer for each job counts, which is what `completions`
 * already returns: a job answered Done and then declined is a job the gardener
 * took back, and nothing is shading anything.
 *
 * @param season - The season as it is drawn.
 * @param log - Everything the gardener has answered.
 * @returns One entry per answered cover job, oldest first.
 */
export function shadingsFrom(season: Season, log: AnswerLog): readonly Shading[] {
  const byId = candidatesById(season);
  const shaded: Shading[] = [];
  for (const completion of completions(log)) {
    const shading = shadingBehind(byId.get(completion.taskId));
    if (shading !== null) shaded.push(shading);
  }
  return shaded;
}

/**
 * One space, with this shading written on the plant the card named.
 *
 * @param space - The space as it stands.
 * @param shading - What the gardener shaded, and until when.
 * @returns The space, or exactly the one that came in.
 */
function shadedSpace(space: GardenSpace, shading: Shading): GardenSpace {
  if (space.id !== shading.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === shading.plantingId
      ? plantingAfterShading(planting, shading.family, shading.until)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/**
 * The stored season with the day each shade cloth is up until on it.
 *
 * The wire and not the drawn season, for the reason every other fold in this
 * folder is on the wire: the wire is what is written back to the device, and
 * rebuilding one shape from the other is how the drawn season and the stored one
 * come to disagree.
 *
 * The same object back where nothing moved, which is what stops a rebuild and a
 * write firing on an answer that changed nothing. Replaying a whole log lands on
 * the furthest day and hands the same season back on every answer before it,
 * because `withShadeUp` only ever moves forward.
 *
 * @param wire - The season as it is stored.
 * @param shadings - What the answer log said, from `shadingsFrom`.
 * @returns The season, with the shade each bed is carrying on it.
 */
export function withShadings(
  wire: WireSeededSeason,
  shadings: readonly Shading[],
): WireSeededSeason {
  return shadings.reduce<WireSeededSeason>((carried, shading) => {
    const spaces = carried.spaces.map((space) => shadedSpace(space, shading));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
