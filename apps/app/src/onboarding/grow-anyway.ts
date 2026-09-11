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
 */

export { refusesGrowAnyway } from './conditions';

/**
 * What a press on the plant list did, which is one of three and only one a pick.
 *
 * Shared by both of the list's groups since 21 August 2026, because both draw
 * one act: the gardener saying they want this crop. Only a struggling row can
 * ever answer `no_route`, because only a struggling row has a struggle to
 * refuse.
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
