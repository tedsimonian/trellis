import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, HeldNote, SowingOpensReason } from '@trellis/domain';

import { HELD_SENTENCE } from '../held/spoken';

/**
 * What a chosen plant is waiting for, said with both of its dates.
 *
 * **The other end of `sowing-closed.ts`.** That module speaks for a plant the
 * calendar has run past; this one speaks for a plant the calendar has not
 * reached yet. Between them the chip's `to plant` stops being a promise with no
 * date on either side of it: a cantaloupe reads its refusal in October and its
 * two dates in February, and says nothing at all only in the weeks when a sowing
 * really is open.
 *
 * **It is carried rather than derived, and that is the difference between the
 * two.** A shut window is a judgement about a crop and a cell, so the phone can
 * reach it through `sowingOutlookFor` with nothing plumbed. The day a sowing
 * opens is the sowing rule's own window: `ruleSowIndoor` counts it back from a
 * frost-guarded planting-out date through the crop's lead weeks, and a second
 * reading of that on the device would be a second copy of the rule. So the
 * engine writes the fact down when it decides to hold, the wire carries it, and
 * this module only chooses words. See `packages/domain/src/held.ts`.
 *
 * **Both dates or neither**, which the engine has already settled: a note with
 * only half of the sentence in it is never written. See `notSownUntilLine`.
 *
 * The words themselves are not chosen here. `held/spoken.ts` is the one table
 * that turns a held reason into a sentence, and the gate over that table is the
 * gate over every held sentence the product can say.
 */

/** Which kind of held reason this module speaks for. */
const SOWING_OPENS = 'sowing_opens';

/** One waiting plant, as its own screen states it. */
export interface WaitingToSow {
  /** Which plant it is, which is the identity of the line rather than its words. */
  readonly plantingId: string;
  /** The crop's own name, which is what the screen above it is headed with. */
  readonly cropName: string;
  /** The sentence, with both days already written as a day and a month. */
  readonly sentence: string;
}

/**
 * The sowing fact a held note carries, or null where it carries another kind.
 *
 * @param note - One held note off the day.
 * @returns The fact, or null.
 */
function sowingFactOf(note: HeldNote): SowingOpensReason | null {
  return note.reason.kind === SOWING_OPENS ? note.reason : null;
}

/**
 * The sowing one planting is waiting on, or null where the day held none for it.
 *
 * @param notes - What the day held back, from the season wire.
 * @param plantingId - Which plant is being asked about.
 * @returns The fact, or null.
 */
function sowingFactFor(
  notes: readonly HeldNote[],
  plantingId: string,
): SowingOpensReason | null {
  for (const note of notes) {
    if (note.planting_id !== plantingId) continue;
    const fact = sowingFactOf(note);
    if (fact !== null) return fact;
  }
  return null;
}

/**
 * The curated record behind one planting of this space, or null.
 *
 * @param space - The space the plant stands in.
 * @param crops - The curated records, keyed by slug.
 * @param plantingId - Which plant is being asked about.
 * @returns The record, or null where the space or the catalogue has no answer.
 */
function cropOfPlanting(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  plantingId: string,
): CropRecord | null {
  const planting = space.plantings.find((one) => one.id === plantingId);
  if (planting === undefined) return null;
  return crops.get(planting.crop_slug) ?? null;
}

/**
 * What one waiting plant is waiting for, or null where nothing is waiting.
 *
 * **One answer per planting and never one per crop.** The day holds a sowing
 * back for a planting, so the note it writes names one, and two sowings of one
 * crop in one bed are two plants a gardener opens separately. Folding them onto
 * the crop said the same fact twice on the space that drew them together, and
 * once that space stopped drawing a list at all it did something worse: a
 * planting already in the ground read the line the batch beside it was held for.
 *
 * A crop with no curated record answers null, which is the same refusal
 * `plantGroups` makes and for the same reason: there is no name to head the line
 * with.
 *
 * @param space - The space the plant stands in.
 * @param crops - The curated records, keyed by slug.
 * @param notes - What the day held back, from the season wire.
 * @param plantingId - Which plant is being asked about.
 * @returns The line, or null.
 */
export function waitingToSow(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  notes: readonly HeldNote[],
  plantingId: string,
): WaitingToSow | null {
  const fact = sowingFactFor(notes, plantingId);
  if (fact === null) return null;
  const crop = cropOfPlanting(space, crops, plantingId);
  if (crop === null) return null;
  return {
    plantingId,
    cropName: crop.common_name,
    sentence: HELD_SENTENCE.sowing_opens(fact),
  };
}
