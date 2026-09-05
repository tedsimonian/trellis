import { countWord } from '../day/copy';

/**
 * Every sentence the season sheet writes, in one file.
 *
 * The sheet says almost nothing of its own: each row's words are the job's own
 * headline, which the engine wrote. What is here is the frame around them, and
 * it is all of it a closed set rather than free text. The when-labels in
 * particular are a vocabulary with rules, not prose: `Done`, `Late`, `Today`,
 * `By Sat`, `Wk of 20`, `Ongoing`, `Early Jun`, `Late Jul`. A form outside that
 * set would be one more thing a gardener has to learn to read.
 *
 * The same rule the rest of the product writes counts by applies here: a count
 * of things inside a sentence is a word up to nine and digits from ten, which
 * is why `countWord` is imported rather than restated.
 */

/**
 * The sheet's title.
 *
 * A claim the app can make honestly, because it holds exactly one season and
 * keeps no history to have held another. On the day onboarding writes a second
 * season, this is the string that moves.
 */
export const SEASON_TITLE = 'Your first season';

/** What a screen reader is given in place of the ringed control that opens it. */
export const SEASON_CONTROL_LABEL = 'The whole season';

/**
 * What pressing the scrim over the season does.
 *
 * **An extension to the design system, marked as one.** The system states the
 * scrim and states that this sheet carries no close control, and it publishes no
 * name for the scrim, so a screen reader announced the only way off the sheet as
 * an unnamed button. This wording is the act rather than the shape: the season
 * is drawn over the day, so leaving it puts the day back. See
 * `docs/design-requests/2026-08-22-naming-the-scrim.md`.
 */
export const CLOSE_THE_SEASON = 'Close the season and go back to the day';

/** The separator between the three facts of the meta line. */
const META_SEPARATOR = ' · ';

/**
 * How much of the season is still ahead of the gardener, in words.
 *
 * @param left - How many jobs are not answered done.
 * @returns The phrase the meta line ends on.
 */
function thingsLeft(left: number): string {
  if (left <= 0) return 'nothing left';
  return `${countWord(left)} ${left === 1 ? 'thing' : 'things'} left`;
}

/** What a garden past its first autumn frost has ahead of it. */
const GROWING_SEASON_OVER = 'the growing season is over';

/**
 * How much growing this garden has left, in words.
 *
 * **The one builder of this phrase in the product**, and the diary reads it from
 * here in the same way `garden/attention.ts` reads `whenByWeekday` below: the
 * sheet and the book are one lane drawn in two directions, so the two of them
 * saying the same thing in two different sets of words is how they come to
 * disagree about one morning.
 *
 * **It names what it counts, which is the whole of why it exists.** The line
 * said `week 24 of 31` until the captain's playtest of 5 September 2026, and
 * their objection was that a year does not have 31 weeks: the figure was
 * arithmetically right and framed against a length the line never named, so it
 * told a gardener nothing about their garden. Weeks of growing left is the same
 * two frost dates asked the way a gardener plans.
 *
 * @param weeks - Whole weeks of growing still ahead, from `seasonPosition`.
 * @returns The phrase, with no capital and no stop, so a caller can set it in a
 *          list or open a sentence with it.
 */
export function growingLeft(weeks: number): string {
  if (weeks <= 0) return GROWING_SEASON_OVER;
  return `${countWord(weeks)} more ${weeks === 1 ? 'week' : 'weeks'} of growing`;
}

/**
 * The one line under the sheet's title: where this garden is, how much growing
 * is left in it, and how much of the work is still open.
 *
 * Every figure in it is derived. The zone is the climate cell's own, the weeks
 * are counted off the frost bands that cell states, and the count is taken over
 * the rows the sheet is about to draw, so a gardener who counts them gets the
 * same answer.
 *
 * @param zone - The hardiness zone, as the climate cell names it.
 * @param weeks - Whole weeks of growing still ahead, from `seasonPosition`.
 * @param left - How many jobs are not answered done.
 * @returns The line.
 */
export function seasonMeta(zone: string, weeks: number, left: number): string {
  return [`Zone ${zone}`, growingLeft(weeks), thingsLeft(left)].join(META_SEPARATOR);
}

/** A job the gardener has already answered done. */
export const WHEN_DONE = 'Done';

/** A job whose window has closed with nothing answered. */
export const WHEN_LATE = 'Late';

/** A job whose window closes today. */
export const WHEN_TODAY = 'Today';

/**
 * A job the season issues again and again rather than once.
 *
 * It has no single date to name, so naming one would be a lie about the shape
 * of the work rather than a rounding of it.
 */
export const WHEN_ONGOING = 'Ongoing';

/**
 * A job close enough that a weekday says everything.
 *
 * The one builder of this label in the product. The garden index's asking word
 * is the same claim about the same job, and `garden-scale.html` draws it as
 * `By Sat` on that row, so `garden/attention.ts` reads it from here rather than
 * writing a second one.
 *
 * @param weekday - The three-letter weekday its window closes on.
 * @returns The label, `By Sat`.
 */
export function whenByWeekday(weekday: string): string {
  return `By ${weekday}`;
}

/**
 * A job far enough out that the week is the honest precision.
 *
 * @param monday - The day of the month that week's Monday falls on.
 * @returns The label, `Wk of 20`.
 */
export function whenInWeekOf(monday: string): string {
  return `Wk of ${monday}`;
}

/** The two halves a month is split into once a week would be a false precision. */
export type MonthPart = 'Early' | 'Late';

/**
 * A job far enough out that only a part of a month is honest.
 *
 * @param part - Which half of the month it falls in.
 * @param month - That month, in its three-letter form.
 * @returns The label, `Early Jun`.
 */
export function whenInPartOfMonth(part: MonthPart, month: string): string {
  return `${part} ${month}`;
}

/**
 * The heading over a run of months with little enough in them to be read as one
 * stretch.
 *
 * @param first - The first month of the run.
 * @param last - The last month of it.
 * @returns The heading, `June to August`.
 */
export function monthRange(first: string, last: string): string {
  return `${first} to ${last}`;
}

/**
 * The same heading where the whole run falls in one year the sheet has to name.
 *
 * `June to August 2026`. The year is said once rather than on each end, because
 * the design system's heading is `June to August` and appending one year is the
 * smallest edit to it; a run that really crosses a year cannot use this and
 * writes both ends out through `monthRange` instead.
 *
 * **An extension to the design system, marked as one.** The system publishes no
 * year on any surface, because until now none of them could span one. See
 * `docs/design-requests/2026-08-25-a-month-that-crosses-a-year.md`.
 *
 * @param first - The first month of the run.
 * @param last - The last month of it.
 * @param year - The year both of them fall in.
 * @returns The heading, `June to August 2026`.
 */
export function monthRangeInYear(first: string, last: string, year: string): string {
  return `${monthRange(first, last)} ${year}`;
}
