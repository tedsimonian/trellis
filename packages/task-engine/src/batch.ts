import type { GardenSpace, Planting } from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { stageASowingEnters } from './stage.js';

/**
 * The batch a succession sowing puts in the ground.
 *
 * `sow.succession` offers the next sowing of a chain that is already running.
 * Until 20 August 2026 answering one changed nothing at all: the sowing bridge
 * on the device covered the two families that start a planting the gardener had
 * already chosen, and a succession card speaks for a chain rather than for a
 * planting nobody has started, so nothing wrote the batch. The chain reads
 * `started_on` off the plantings, so with nothing written the anchor never moved
 * and the card's own figure climbed: a gardener who had sown eleven batches of
 * radish was told on 22 August that the last one went in a hundred and twenty
 * nine days ago, and the diary note carried the same figure.
 *
 * **The captain settled it on 20 August 2026: the answer writes the new batch
 * into the garden.** One tap is the whole point of that card, and leading the
 * gardener into the add-a-plant flow instead would ask them to do the same job
 * twice, once in the bed and once in the app. They have actually put seed in the
 * ground, and a fact about the garden is what this product records.
 *
 * **A second planting rather than a bigger one.** The chain is anchored on
 * `started_on`, and one planting carries one of those, so folding the new batch
 * into the count of the batch before it would either leave the anchor where it
 * was or lose the day the first batch went in. Two plantings is also what the
 * card promises in as many words: "the bed is carrying two batches at different
 * sizes rather than one that all arrives at once".
 *
 * **Nothing here is invented.** Every field of the new batch is read off the
 * batch it follows on behind, off the crop's own spine, or off the day the
 * gardener says the seed went in. See `batchFollowing` for each one.
 *
 * Pure, with the day taken as an argument. Both the device and the simulator
 * fold an answer through this, because two folds would be two answers to what
 * sowing another batch means.
 */

/** One succession card the gardener answered Done. */
export interface SuccessionSowing {
  /**
   * The day the card fell due, as `YYYY-MM-DD`.
   *
   * Its own `window_start`, which for this family is the day the generator ran:
   * a succession card is offered on the day it falls due and not before, so its
   * window opens the day it is made. The new batch takes its identity from it,
   * which is the whole of the idempotence: answering one card sows one batch
   * however many times the answer log is replayed, and two cards of one chain
   * fall due on different days because the second is counted from the day the
   * first one's batch went in.
   *
   * The job's own identifier would say the same thing and cannot be used. It
   * carries the planting it speaks for, the speaker of a chain is the batch that
   * went in most recently, and that batch would then be named after the job that
   * sowed it: eleven sowings of radish grew an identifier of eleven thousand
   * characters before this was measured on 20 August 2026.
   */
  readonly dueOn: string;
  /**
   * The planting the card spoke for, which the new batch follows on behind.
   *
   * One planting speaks for a chain, which is the generator's own rule, so this
   * is the batch that went in most recently. Every fact the new batch cannot
   * read off the crop record is read off this one.
   */
  readonly afterPlantingId: string;
  /**
   * The day the seed actually went in, as `YYYY-MM-DD`.
   *
   * The gardener's own answer and never the day they gave it. A job answered
   * after its window has closed is asked which day the work happened on, and
   * that is the day this batch started; see `day/completion.ts`.
   */
  readonly on: string;
}

/**
 * The identifier the batch one answered succession card sowed is known by.
 *
 * Derived rather than minted, so the same answer read twice names the same batch
 * and the fold can tell a batch it has already sown from one it has not. Three
 * parts and each of them is a fact about the card: the space it was raised in,
 * the crop it sows, and the day it fell due. It is the same shape every other
 * planting identifier in this product has.
 *
 * The day it went in is deliberately not one of them. A card answered after its
 * window closed carries the day the gardener says they sowed, and two cards of
 * one chain can carry the same one; the day each fell due is the card's own and
 * cannot be moved by an answer.
 *
 * @param spaceId - The space the card was raised in.
 * @param cropSlug - The crop being sown again.
 * @param dueOn - The day the card fell due, as `YYYY-MM-DD`.
 * @returns The identifier.
 */
export function batchPlantingId(spaceId: string, cropSlug: string, dueOn: string): string {
  return `${spaceId}-${cropSlug}-batch-${dueOn}`;
}

/**
 * The new batch, built from the one it follows on behind.
 *
 * Every field is derived and none is chosen:
 *
 * - the container is the one the card names, which is the container the batch
 *   before it stands in;
 * - the crop and the cultivar are the same seed, because a succession sowing is
 *   the same crop again and the card says so;
 * - the count is the count of the row it follows. A curated record cannot say
 *   how many plants a gardener sowed, and the card asks for "one short row"
 *   behind the row already growing, so the row that is already there is the
 *   only honest measure of the one going in beside it. A gardener who stepped
 *   the first batch up to forty gets forty again; a first planting of one, which
 *   is what both paths through the app write, gets one;
 * - the stage is the stage the crop's own record says a completed sowing enters;
 * - the two dates are the day the gardener says the seed went in;
 * - `raised_under_cover` is false, because the succession rule fires in an
 *   outdoor space alone and the card sows a drill in the bed.
 *
 * `planting_year_index` is 1 rather than the year of the batch before it: this
 * batch was sown today, so it is in its first year whatever the plant beside it
 * is in. `supply_marks` is empty because an `active` planting wants no supplies;
 * `wantsSupply` in `supply.ts` is what reads that. `jobs_done` is empty for the
 * plainest reason of all: this plant went in this morning and nothing has been
 * done to it yet, least of all a job that only ever happens once.
 *
 * @param id - What this batch is known by, from `batchPlantingId`.
 * @param after - The batch this one follows on behind.
 * @param stageKey - The stage a completed sowing of this crop enters.
 * @param sowing - The card that was answered and the day the seed went in.
 * @returns The batch.
 */
function batchFollowing(
  id: string,
  after: Planting,
  stageKey: Planting['current_stage_key'],
  sowing: SuccessionSowing,
): Planting {
  return {
    id,
    container_id: after.container_id,
    crop_slug: after.crop_slug,
    ...(after.cultivar === undefined ? {} : { cultivar: after.cultivar }),
    quantity: after.quantity,
    source: 'seed',
    status: 'active',
    current_stage_key: stageKey,
    stage_entered_on: sowing.on,
    started_on: sowing.on,
    raised_under_cover: false,
    hardening_off_days_done: 0,
    planting_year_index: 1,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
}

/**
 * The batch a completed succession sowing put in the ground, or null.
 *
 * Null for the three reasons a batch cannot be built, and each of them is a fact
 * about the garden rather than a failure: the space already holds this batch, so
 * the answer has been read before; the planting the card spoke for is no longer
 * there, which is a garden that moved under a stale answer; or the crop's record
 * names no sowing stage at all, which would leave the batch with nowhere to
 * stand on its own spine.
 *
 * @param space - The space the card was raised in.
 * @param crop - The curated record behind the crop being sown.
 * @param sowing - The card that was answered and the day the seed went in.
 * @returns The batch, or null where there is none to sow.
 */
export function batchSownBySuccession(
  space: GardenSpace,
  crop: CropRecord,
  sowing: SuccessionSowing,
): Planting | null {
  const id = batchPlantingId(space.id, crop.slug, sowing.dueOn);
  if (space.plantings.some((planting) => planting.id === id)) return null;
  const after = space.plantings.find((planting) => planting.id === sowing.afterPlantingId);
  if (after === undefined) return null;
  const stage = stageASowingEnters(crop.stages, 'sow.direct');
  if (stage === undefined) return null;
  return batchFollowing(id, after, stage.stage_key, sowing);
}

/**
 * One space, with the batch a completed succession sowing put in it.
 *
 * The same space back where there was nothing to sow, which is what lets a
 * caller fold an answer unconditionally and still write nothing on the ordinary
 * day.
 *
 * @param space - The space as it stands.
 * @param crop - The curated record behind the crop being sown.
 * @param sowing - The card that was answered and the day the seed went in.
 * @returns The space, carrying one more batch.
 */
export function spaceAfterSuccessionSowing(
  space: GardenSpace,
  crop: CropRecord,
  sowing: SuccessionSowing,
): GardenSpace {
  const batch = batchSownBySuccession(space, crop, sowing);
  return batch === null ? space : { ...space, plantings: [...space.plantings, batch] };
}
