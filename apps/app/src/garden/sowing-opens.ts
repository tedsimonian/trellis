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

/** One waiting plant, as the space screen states it. */
export interface WaitingToSow {
  /** Which crop it is, which is the identity of the line rather than its words. */
  readonly cropSlug: string;
  /** The crop's own name, which is what the chip above it is headed with. */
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
 * The sowing each planting is waiting on, keyed by planting.
 *
 * @param notes - What the day held back, from the season wire.
 * @returns The fact behind every planting the day held a sowing for.
 */
function sowingFactsByPlanting(notes: readonly HeldNote[]): ReadonlyMap<string, SowingOpensReason> {
  const facts = new Map<string, SowingOpensReason>();
  for (const note of notes) {
    const fact = sowingFactOf(note);
    if (fact !== null) facts.set(note.planting_id, fact);
  }
  return facts;
}

/**
 * What each waiting plant in this space is waiting for.
 *
 * **One line per crop and never one per planting.** Two sowings of radish
 * chosen for the same bed are waiting on one window, so a line each would be the
 * screen saying one fact twice. The chips above already tell the two batches
 * apart, and they are what a tap acts on.
 *
 * **The gardener's own order**, taken by walking the space's plantings rather
 * than the notes, because the chip row above is in that order and two lists of
 * one bed in two orders is a screen the eye cannot pair up.
 *
 * A crop with no curated record is skipped, which is the same refusal
 * `plantGroups` makes and for the same reason: there is no name to head the line
 * with, and that is not a reason to say nothing about the rest of the bed.
 *
 * @param space - The space being drawn.
 * @param crops - The curated records, keyed by slug.
 * @param notes - What the day held back, from the season wire.
 * @returns One line per waiting crop, in the order the gardener planted them.
 */
export function waitingToSow(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  notes: readonly HeldNote[],
): readonly WaitingToSow[] {
  const facts = sowingFactsByPlanting(notes);
  const said = new Set<string>();
  const waiting: WaitingToSow[] = [];
  for (const planting of space.plantings) {
    const fact = facts.get(planting.id);
    const crop = crops.get(planting.crop_slug);
    if (fact === undefined || crop === undefined || said.has(crop.slug)) continue;
    said.add(crop.slug);
    waiting.push({
      cropSlug: crop.slug,
      cropName: crop.common_name,
      sentence: HELD_SENTENCE.sowing_opens(fact),
    });
  }
  return waiting;
}
