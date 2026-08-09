import { z } from 'zod';

import type { ReadinessMark } from '@trellis/domain';

/**
 * What the gardener has said about owning what a plant needs, and where it is kept.
 *
 * The mark is the whole point of the container spec card. A specification nobody
 * has confirmed is a document; a specification with a have-or-need mark against
 * it is a job, and the count at the foot of the list is what makes the
 * difference visible. A mark that did not survive leaving the screen would put
 * the card back to being a document.
 *
 * Three states, because unknown is not the same as fine. `not_said` is the
 * default for every planting and it counts as outstanding, since assuming
 * otherwise would be the product inventing what the gardener told it.
 *
 * The store is the device, exactly as the day's answers are, and for the same
 * reason: the signed-in role holds no write privilege on any table yet and the
 * planting rows these point at do not exist. When they do, this becomes a write
 * to `supply_marks` and the shape stored here is the shape it will send.
 *
 * This module holds only the parts that are pure. `use-garden` is the storage.
 */

/** What the gardener has said, keyed by planting. */
export type SupplyMarks = Readonly<Record<string, ReadinessMark>>;

/**
 * The storage key.
 *
 * Not keyed by day, unlike the day's answers: owning a pot is a fact about the
 * gardener's shed rather than about today, so it carries across the season.
 */
export const MARKS_KEY = 'trellis.garden-marks.v1';

/** What a stored mark set has to look like to be believed. */
const marksSchema = z.record(z.string(), z.enum(['have_it', 'need_it', 'not_said']));

/**
 * A stored mark set, or nothing when there is nothing to believe.
 *
 * A malformed value is discarded rather than repaired, in the same way a
 * malformed answer set is. Every planting then falls back to `not_said`, which
 * is the honest answer: the product has not been told.
 *
 * @param stored - Whatever came out of device storage, including null.
 * @returns The marks.
 */
export function marksFrom(stored: string | null): SupplyMarks {
  if (stored === null) return {};
  try {
    return marksSchema.parse(JSON.parse(stored));
  } catch {
    return {};
  }
}

/**
 * The next mark in the cycle a tap moves through.
 *
 * Two taps and no more, because there are only two answers the gardener has:
 * they own it or they do not. `not_said` is where every planting starts and is
 * never somewhere a tap can return to, since saying "I have not said" is not
 * something anybody means to do.
 *
 * @param mark - What the card says now.
 * @returns What it says after a tap.
 */
export function nextMark(mark: ReadinessMark): ReadinessMark {
  return mark === 'have_it' ? 'need_it' : 'have_it';
}

/**
 * The mark set with one more mark in it.
 *
 * @param marks - What has been said so far.
 * @param plantingId - The planting being marked.
 * @param mark - What the gardener said.
 * @returns A new mark set.
 */
export function withMark(marks: SupplyMarks, plantingId: string, mark: ReadinessMark): SupplyMarks {
  return { ...marks, [plantingId]: mark };
}
