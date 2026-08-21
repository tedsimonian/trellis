import type { Struggle, StruggleKind } from './shortlist';

/**
 * What pressing "Grow it anyway" on a struggling crop does.
 *
 * The control exists so a gardener can overrule the app's judgement about their
 * own garden. Too shallow, wrong time of year, a pot of the wrong kind: every
 * one of those is the app's opinion about a place it has never seen, and the
 * gardener standing in front of the bed is entitled to a different one.
 *
 * **One of the nine is not an opinion.** `never_reaches_the_ground` is raised by
 * `sowingOutlook` when a crop has to be started under cover and there is no
 * curated route from the tray into the ground, so it is the app saying it has no
 * instructions for the move rather than saying the garden is wrong. There is
 * nothing there for a gardener to overrule, and honouring the press builds a
 * plan that cannot exist: before 2026-08-21 a sweet pepper grown anyway in an
 * open bed drew two cards telling the gardener to buy seed and raised-bed mix,
 * and then said nothing at all for the remaining two hundred days, because no
 * sowing task could ever be generated for it.
 *
 * So the press is refused for that one reason and honoured for the other eight,
 * and the screen says so with the sentence the row already carries. The table
 * below is a `Record` over every kind rather than one comparison, so a tenth
 * struggle cannot be added without somebody deciding which of the two it is.
 *
 * The outcome type is here as well and is the wider of the two things this file
 * holds: since 21 August 2026 the fitting group carries a control too, and both
 * presses answer it. Only this rule can produce `no_route`, which is why the
 * type sits beside it, and a crop that fits has no struggle for it to read.
 */

/** Whether the gardener may overrule this refusal, one answer per kind. */
const CAN_BE_OVERRULED: Readonly<Record<StruggleKind, boolean>> = {
  // Eight judgements about this garden, every one of them the gardener's to
  // disagree with. Their bed may be deeper than the band they picked, their
  // autumn milder than the frost date, their windowsill brighter than the
  // bearing they gave.
  runs_past_your_season: true,
  too_late_this_year: true,
  no_sowing_left: true,
  needs_to_be_outside: true,
  sown_outdoors_only: true,
  wrong_container: true,
  not_deep_enough: true,
  not_enough_sun: true,
  // The one statement about the product rather than about the garden.
  never_reaches_the_ground: false,
};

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
  /** Refused: there is no route from the tray to the ground to plan. */
  | 'no_route'
  /**
   * Refused: the plan holds no more plantings.
   *
   * No plan sets that ceiling today, so nothing draws this; see `MVP_ALLOWANCES`
   * in `@trellis/domain`. It is named rather than folded into `picked` because a
   * press that did not pick must not answer that it did.
   */
  | 'no_room';

/**
 * Whether the press has to be refused, whatever the plan's room says.
 *
 * @param struggle - How the crop does not fit, or null on a crop that fits.
 * @returns True where the app has no route to plan and the press cannot stand.
 */
export function refusesGrowAnyway(struggle: Struggle | null): boolean {
  return struggle !== null && !CAN_BE_OVERRULED[struggle.kind];
}
