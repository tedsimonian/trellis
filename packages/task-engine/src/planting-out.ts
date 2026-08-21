import type { Exposure } from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';

/**
 * What the move into the ground rests on, and whether the product could make it
 * at all.
 *
 * The same shape `sowing-confidence.ts` holds for the job at the other end of
 * the spine, and it exists for the same reason. `ruleTransplant` cites these
 * paths on the candidate it builds and `validateCandidates` refuses a candidate
 * citing a field the record marks `low`, so these two lists decide whether a
 * planting-out job can exist for a crop at all. A second reading of the same
 * records anywhere else is how two parts of the product come to disagree about
 * one crop.
 *
 * **A sowing under cover is a promise to plant out.** The card says so in the
 * gardener's own words, "These go outside in about 9 weeks", and finding 3 of
 * MVP walkthrough 7 is what happens when the product cannot keep it: sweet
 * pepper alone in an outdoor bed from 1 March produced five cards, then silence
 * for seven months. Its record marks `hardening_off_days` low, so no day of the
 * run is ever released, `hardening_off_days_done` never moves off zero, and
 * `transplantHold` holds the plants on a run that will never happen. The plant
 * stands at `seedling` until the season ends.
 *
 * `transplantHold` already names that shape as the one thing worse than
 * silence, for the greenhouse case it does handle. This is the other way into
 * it, and the answer is the same: do not promise the sowing.
 */

/** The day the plants go out is dated from this. */
const PLANT_OUT_DATE_FIELD = 'sowing.transplant_weeks_relative_to_last_frost';

/**
 * The run the plants have to have done first, where there is one.
 *
 * Only where there is one. A plant moving from a tray on the bench into the bed
 * under the same glass meets no full sun, no wind and no night, so the run is
 * skipped there and the field has no part in the job.
 */
const HARDENING_FIELD = 'sowing.hardening_off_days';

/** How far apart the plants stand once they are in. */
const PLANT_OUT_SPACING_FIELD = 'sowing.spacing_in_row_cm';

/** What planting out rests on wherever the plants are going. */
const PLANT_OUT_FIELDS: readonly string[] = [PLANT_OUT_DATE_FIELD, PLANT_OUT_SPACING_FIELD];

/**
 * The same with the run in it, in the order the job reads them: the day it is
 * dated on, the run it waits for, and the spacing it is done at.
 */
const HARDENED_PLANT_OUT_FIELDS: readonly string[] = [
  PLANT_OUT_DATE_FIELD,
  HARDENING_FIELD,
  PLANT_OUT_SPACING_FIELD,
];

/**
 * The curated fields a planting-out job rests on.
 *
 * @param hardensOff - Whether the plants are hardened off before they go in.
 * @returns The dotted paths, which the validator reads confidence off.
 */
export function plantOutFields(hardensOff: boolean): readonly string[] {
  return hardensOff ? HARDENED_PLANT_OUT_FIELDS : PLANT_OUT_FIELDS;
}

/**
 * Whether a plant raised under cover in this space is hardened off first.
 *
 * The roof and nothing else. Hardening off is acclimatising a soft plant to
 * full sun, to wind and to the night, and a plant moving into a bed under the
 * same glass meets none of the three.
 *
 * @param exposure - What the space is exposed to.
 * @returns True where the run means something.
 */
export function hardensOffIn(exposure: Exposure): boolean {
  return exposure === 'outdoor';
}

/**
 * Whether a plant this crop raises under cover could ever reach the ground here.
 *
 * Asked of the crop and the place rather than of a planting, because it is the
 * question that has to be answered before a seed goes into a tray. The answer
 * moves with the roof: a record that marks its hardening-off period low can
 * still be raised and planted out under glass, where no day of the run is asked
 * for, and cannot be raised outdoors at all.
 *
 * @param crop - The curated record.
 * @param exposure - What the space is exposed to.
 * @returns True where the move into the ground could be offered.
 */
export function reachesTheGround(crop: CropRecord, exposure: Exposure): boolean {
  return silencingField(crop, plantOutFields(hardensOffIn(exposure))) === null;
}
