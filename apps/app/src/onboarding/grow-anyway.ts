/**
 * What pressing "Grow it anyway" on a struggling crop does.
 *
 * The rule itself moved into `conditions.ts` on 11 September 2026 and is
 * re-exported from here, because that is where `CAN_BE_OVERRULED` now lives: the
 * matrix reads it to decide a status and this press reads it to decide whether
 * it stands, and two tables saying which refusals are the gardener's to overrule
 * is two places for them to disagree about the same crop. The docblock on it
 * there carries the whole reasoning, including the two refusals that are
 * statements about the product rather than about the garden.
 *
 * What is left here is the outcome type, which is the wider of the two things
 * this file held: since 21 August 2026 the fitting group carries a control too,
 * and both presses answer it. Only the refusal above can produce `no_route`,
 * which is why the type sits beside the re-export of it, and a crop that fits
 * has no struggle for it to read.
 *
 * What a press hands over is here too, for the same reason: three surfaces make
 * it and two hooks take it, so the shape belongs beside the outcome rather than
 * in whichever of them was written first.
 */

import type { CropRecord } from '@trellis/crop-schema/pure';

import type { Struggle } from './conditions';

export { refusesGrowAnyway } from './conditions';

/**
 * What a press hands over, which is the crop and the way it does not fit.
 *
 * Two fields rather than a whole row, because those are the two a press really
 * reads: the slug is what enters the picks and the struggle is what
 * `refusesGrowAnyway` answers. A `ShortlistRow` satisfies it as it stands, so
 * the groups of the list of what is already growing are untouched by it.
 *
 * The catalogue is what asked for it. Its cards carry no sentence at all, which
 * is the whole of what the playtest of 11 September 2026 changed, so a row of it
 * has no `reason` to hand over and writing one for the press would be inventing
 * the prose the change removed.
 */
export interface GrowRequest {
  readonly crop: CropRecord;
  /** How it does not fit, on a crop that does not, and null on one that does. */
  readonly struggle: Struggle | null;
}

/**
 * What a press that takes a crop did, which is one of three and only one a pick.
 *
 * Shared by every group and every status since 21 August 2026, because all of
 * them draw one act: the gardener saying they want this crop. Only a struggling
 * row can ever answer `no_route`, because only a struggling row has a struggle
 * to refuse.
 */
export type GrowOutcome =
  /** The crop is in the picks now. */
  | 'picked'
  /** Refused: the app has no plan it could build, so the press cannot stand. */
  | 'no_route'
  /**
   * Refused: the plan holds no more plantings.
   *
   * No plan sets that ceiling today, so nothing draws this; see `MVP_ALLOWANCES`
   * in `@trellis/domain`. It is named rather than folded into `picked` because a
   * press that did not pick must not answer that it did.
   */
  | 'no_room';
