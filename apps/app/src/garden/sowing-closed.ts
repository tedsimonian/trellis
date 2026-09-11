import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  formatIsoDate,
  parseIsoDate,
  type ClimateCell,
  type Exposure,
  type Planting,
} from '@trellis/domain';
import { sowingOutlookFor } from '@trellis/task-engine';

import { PLANNED } from './stage';

/**
 * Whether every way of starting a chosen plant has run out, and the day it did.
 *
 * **The silence this closes is the largest one the product has.** A cantaloupe
 * in a Minneapolis raised bed gets one card in 245 days and a kale gets none,
 * and until this module existed the Garden tab said `Cantaloupe to plant` on
 * 31 October exactly as it had said it on 1 March. The engine already knew: it
 * writes `the last outdoor sowing window this crop's record states shut on
 * 2027-05-05` on all 179 of the days that follow, into a developer's terminal
 * and nowhere else.
 *
 * **It is derived rather than carried, and nothing had to be plumbed for it.**
 * `sowingOutlookFor` is the one judgement the crop shortlist and the sowing
 * rules already share, and `apps/app/src/use-season.tsx` already carries both
 * the curated records and the guarded climate cell on the device. So the plant's
 * row and the diary read the same answer setting up's own narrowing reads, and no
 * surface can come to a different conclusion about the same crop on the same
 * day.
 *
 * **This is not the ending `end.ts` writes.** That one ends an `active` planting
 * the first autumn frost caught short of a picking. Every plant this speaks for
 * is still `planned`, so it never becomes `failed` and PR 238's ending can never
 * reach it. They are two different endings at two different ends of a plant's
 * life, and each needs its own reader.
 */

/**
 * The one planting source a sowing window is a fact about.
 *
 * A gardener who bought plants is not waiting on a sowing: `ruleSowDirect` and
 * `ruleSowIndoor` both take a planting only where `source` is `seed`, so a
 * bought courgette whose seed window shut in April is starting a way this rule
 * says nothing about. Telling that gardener their sowing window has gone would
 * be the product refusing a plant it never offered to sow.
 */
const FROM_SEED = 'seed';

/**
 * Whether this planting is one a sowing is still the only way into.
 *
 * Chosen, not in the ground, and starting from seed. A planting already `active`
 * is past every window that could shut on it, and one that ended has an ending
 * of its own.
 *
 * @param planting - The planting.
 * @returns True where a sowing is the whole of what it is waiting for.
 */
function isWaitingOnASowing(planting: Planting): boolean {
  return planting.status === PLANNED && planting.source === FROM_SEED;
}

/**
 * The day the last way of starting this plant shut, or null while one is left.
 *
 * **The gardener's own calendar day, never an instant.** Both readers hand it
 * the same `YYYY-MM-DD` the rest of the app works in, because `sowingOutlookFor`
 * keeps a window open on the day it closes: an instant halfway through that day
 * reads shut while midnight of the same day reads open, so a row and a diary
 * entry fed two different granularities would disagree for one whole day, once a
 * year, per crop.
 *
 * @param planting - The planting the row and the diary are speaking about.
 * @param crop - Its curated record, absent where the catalogue has none.
 * @param climate - The cell being planned against, terrain guard already applied.
 * @param exposure - What the space it would go into is exposed to.
 * @param today - The day being asked about, in `YYYY-MM-DD` form.
 * @returns The day the last window shut, as `YYYY-MM-DD`, or null.
 */
export function sowingClosedOn(
  planting: Planting,
  crop: CropRecord | undefined,
  climate: ClimateCell,
  exposure: Exposure,
  today: string,
): string | null {
  if (crop === undefined || !isWaitingOnASowing(planting)) return null;
  const outlook = sowingOutlookFor(crop, climate, parseIsoDate(today), exposure);
  if (outlook.kind !== 'shut' || chosenAfterItShut(planting, outlook.on)) return null;
  return formatIsoDate(outlook.on);
}

/**
 * Whether the gardener chose this plant knowing the door was already closed.
 *
 * **The one plant this module must say nothing about.** `Grow it anyway` is a
 * real control as of 25 August 2026: a crop taken through it past its own window
 * is offered the sowing from the day it was taken, so a row reading `Past its
 * sowing window` would sit on the Garden tab arguing with the card on the Tasks
 * screen, and `closingOf` in the diary would file "the last day it could have
 * gone in was 5 May, and it was still to plant" about a plant that did not exist
 * on 5 May.
 *
 * That gardener is not owed the sentence twice either. `chosen-anyway.ts` files
 * the reason they were shown, on the day they were shown it, which is what
 * `scenario-plant-list.html` asks for: the product is honest once and then gets
 * out of the way.
 *
 * @param planting - The planting, which carries the day it was chosen.
 * @param shutOn - The day the last window shut.
 * @returns True where the planting is younger than the closed door.
 */
function chosenAfterItShut(planting: Planting, shutOn: Date): boolean {
  return parseIsoDate(planting.stage_entered_on).getTime() > shutOn.getTime();
}
