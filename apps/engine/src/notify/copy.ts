import { tokens } from '@trellis/design-tokens';
import { formatMeasurement, type UnitPreferences } from '@trellis/domain';
import { frostNightPhrase } from '@trellis/task-engine';

/**
 * Every sentence a notification writes, in one file.
 *
 * The same arrangement `packages/task-engine/src/templates.ts` and the app's own
 * copy modules are in, and for the same reason: `eslint.config.mjs` names each
 * of them in the folk-measure and hardcoded-unit gates, so a dimension written
 * here has to be a number and a unit and the unit has to come from the
 * gardener's own setting.
 *
 * There are only three sentences here, and that is the point. A notification is
 * the one surface the product cannot recall, so almost everything it says is
 * the task's own words, written once from a template, held to the design
 * system's caps and already rendered in the gardener's units. What is left is
 * the line for a day with nothing on it, the line naming when the next thing
 * is, and the frost title, which exists because copy rule 6 requires the
 * interrupt to state the number and no task headline carries one.
 *
 * The seven copy rules from the design system's notification scenario govern
 * all three. Rule 0 is the captain's and overrides the rest: never hedge a
 * window or a frost. Rule 2 is what shapes them: the title is the fact and the
 * body is the reason, and both halves have to survive truncation independently,
 * because on a watch only the title arrives.
 */

/**
 * What the digest says on a day with nothing to do.
 *
 * The design system's own title, verbatim. Rule 4 is why there is one at all: a
 * silent morning is indistinguishable from a broken sync, and one quiet line a
 * day is what tells a beginner the system is still watching.
 */
export const NOTHING_TO_DO_TODAY = 'Nothing to do today';

/**
 * What that day says underneath, when there is something coming.
 *
 * The prototype's own lock-screen sentence. The scenario card writes a
 * different body under each of its three quiet days, and each is about that
 * day's particular garden, so none of them generalises into a rule; this one
 * does, and it is built from a date the engine already holds rather than from a
 * crop name it would have to inflect.
 *
 * @param weekday - The day the next job opens on, in full.
 * @returns The line under the title.
 */
export function nextThingLine(weekday: string): string {
  return `The next thing is on ${weekday}.`;
}

/**
 * What the frost interrupt says at the top.
 *
 * Copy rule 6: the interrupt says the number. "Low near -1" rather than "frost
 * warning", because a beginner does not know what a frost warning means for a
 * tomato seedling and a negative number is something they act on. Rule 0 is why
 * there is no *likely* and no *possible* in it: the engine has already decided,
 * and a hedge hands the decision back to somebody who cannot make it.
 *
 * The word "Frost" carries the alarm and the figure carries the size of it,
 * which is the repository's standing rule that frost is named in words as well
 * as in numbers: minus two reads as -2 to one gardener and as 28 to another,
 * and all of the warning is in the minus sign.
 *
 * **The night is named by `frostNightPhrase` and not here.** This wrote its own
 * shapes until 22 August 2026 and counted the nights off its own calendar, while
 * the task whose headline travels in the body beneath it took its night from the
 * task engine. One message could then name one night twice, in two different
 * words: "Frost on Wednesday night" in the title over "Cover the tomato tonight"
 * in the body. One night, one name, so the phrase comes from the one function
 * that decides it and this sentence only puts it in a title.
 *
 * @param temperature - The night's low, already in the gardener's own scale.
 * @param nightsAway - Whole calendar days from now to that night, in the garden's
 *        own timezone.
 * @param night - That night, on the UTC day boundary the forecast is keyed on.
 * @returns The title.
 */
export function frostTitle(temperature: string, nightsAway: number, night: Date): string {
  return `Frost ${frostNightPhrase(nightsAway, night)}, low of ${temperature}`;
}

/**
 * A night's low, in the gardener's own scale.
 *
 * Every curated and forecast figure in this product is stored in Celsius and
 * converted on the way out, per amendment A6, and `formatMeasurement` is the
 * one place a number and a unit are joined.
 *
 * @param minimumC - The night's minimum, in degrees Celsius.
 * @param units - The gardener's two unit settings.
 * @returns The figure with its unit.
 */
export function nightLow(minimumC: number, units: UnitPreferences): string {
  return formatMeasurement({ value: minimumC, unit: 'C' }, units);
}

/**
 * The body to send beside a title, or nothing where the pair will not fit.
 *
 * Dropped rather than cut. `notificationMaxChars` is 90 "because anything
 * longer is truncated by the operating system anyway, so a sentence that needs
 * the tail is a sentence that will be misread", and copy rule 2 is that both
 * halves survive truncation independently: the title alone is still true, and a
 * task headline is capped at 48 so it always fits on its own.
 *
 * @param title - The fact.
 * @param body - The reason.
 * @returns The reason, or null.
 */
export function bodyIfItFits(title: string, body: string): string | null {
  return fitsOneNotification(title, body) ? body : null;
}

/**
 * The characters counted between a title and the body under it.
 *
 * One, for the break between them. The design system's own week of eight
 * messages counts each pair two characters above the bare sum of its two
 * halves, so this is one short of that: the separator the card counted is not
 * stated anywhere and inventing a second one to match an arithmetic is worse
 * than being a character conservative. It matters for exactly one message
 * length, and at that length the pair is sent rather than dropped.
 */
const TITLE_AND_BODY_SEPARATOR = 1;

/**
 * Whether a title and a body fit in one notification.
 *
 * `notificationMaxChars` is 90 "because anything longer is truncated by the
 * operating system anyway, so a sentence that needs the tail is a sentence that
 * will be misread", and the cap covers both halves together, which is how the
 * design system's own week measures them.
 *
 * @param title - The fact.
 * @param body - The reason.
 * @returns True where both can be sent.
 */
function fitsOneNotification(title: string, body: string): boolean {
  return (
    title.length + TITLE_AND_BODY_SEPARATOR + body.length <= tokens.renderRule.notificationMaxChars
  );
}
