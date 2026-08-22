import { putsShadeUp, withShadeUp, type Planting, type TaskFamily } from '@trellis/domain';

/**
 * The shade over a bed, which is the fact the heat interrupt reads.
 *
 * `ruleHeatProtect` asks a gardener to shade a crop for a run of hot days. Until
 * 21 August 2026 nothing recorded that they had: the card was raised again the
 * next morning, and the morning after, for as long as the run was still in the
 * forecast. On the 2027 Minneapolis season one radish batch was handed
 * twenty-three cards in its life and eighteen of them were that one sentence,
 * and under the day's four-card cap each of them displaced a picking.
 *
 * Two halves fixed it and this is the second. The first is the window: a heat
 * card now runs to the end of the spell rather than to the end of the day, so
 * one unanswered card stands for the whole spell and duplicate suppression stops
 * a second. That is enough wherever a job the gardener has answered still counts
 * as open, which is how the phone replays a season. It is not enough on the
 * server: `readOpenTasks` reads released tasks alone, so a completed card stops
 * suppressing the moment it is answered. So the answer writes the day the shade
 * is standing until onto the plants, and this rule reads it back;
 * `plantings.shade_up_until` is where it lives on the account, as of
 * `0032_what_the_shade_is_standing_until.sql`.
 *
 * This is the engine's own move beside the rule that raised the card, for the
 * reason `plantingAfterWatering` beside it is: the scripted gardener in the
 * season simulator, the real one on the phone and the pass that reads the
 * account back have to mean the same thing by shading a bed, and three
 * spellings of that would be three different gardens.
 */

/**
 * The plant, with the day the shade a finished job put up is standing until.
 *
 * A job of any other family hands the same plant back untouched, so a caller can
 * fold every answer through this without asking first, exactly as it can through
 * `plantingAfterWatering`.
 *
 * The day is the card's own last usable day rather than the day the gardener
 * answered. The card names a spell and its window runs to the end of it, so that
 * is how long the cloth is up for; the day it went up says nothing about when it
 * comes off.
 *
 * @param planting - The plant as it stands.
 * @param family - The family of the job that was answered.
 * @param until - The last day the shade is up for, as a calendar date.
 * @returns The plant, with the day written where the job put shade up.
 */
export function plantingAfterShading(
  planting: Planting,
  family: TaskFamily,
  until: string,
): Planting {
  if (!putsShadeUp(family)) return planting;
  return withShadeUp(planting, until);
}

/**
 * The day the shade over a group of plants is standing until, or null where none
 * is up.
 *
 * Read across the whole group rather than off one plant, because the cloth is
 * one sheet over one bed and `JOB_SUBJECT_BY_FAMILY` says so. That is also what
 * lets the answer be written to the one plant the card named: a batch sown into
 * the same bed a week later is under the same cloth without anything having had
 * to reach forward and write to it.
 *
 * @param plantings - Every plant of one crop in one container.
 * @returns The furthest day any of them is shaded until, or null.
 */
export function shadeStandingUntil(plantings: readonly Planting[]): string | null {
  let furthest: string | null = null;
  for (const planting of plantings) {
    const until = planting.shade_up_until;
    if (until !== undefined && (furthest === null || until > furthest)) furthest = until;
  }
  return furthest;
}
