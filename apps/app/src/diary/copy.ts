/**
 * Every sentence the diary writes, in one file.
 *
 * The entries themselves come from the template catalogue, in the gardener's own
 * units, which is why nothing here writes about a plant. These are the words
 * around them: the title, the chapter headings and what the book says on a day
 * nothing has been filed.
 *
 * The register is the design system's diary voice and it is the one place in the
 * product that writes in the past tense and says we. Short sentences, a number
 * where there is one, no apology and nothing about how the gardener must be
 * feeling. `eslint.config.mjs` names this file in the folk-measure and
 * hardcoded-unit gates, in the same way it names the task copy.
 */

/** The title in the app bar. */
export const DIARY_TITLE = 'The diary';

/**
 * The line under it, which is the whole argument for the screen in four words.
 *
 * One book for the whole garden. Entries are filed by date and never by bed or
 * pot, so a plant that moves from a sill to a porch to a bed over one season
 * still tells one story instead of breaking into three.
 */
const EVERYWHERE = 'Everything, everywhere.';

/**
 * How far into the season the gardener is, and what the book covers.
 *
 * @param weeks - Whole weeks since the season's first day, counting from one.
 * @returns The line under the title.
 */
export function seasonProgressLine(weeks: number): string {
  return weeks <= 1 ? `Your first week. ${EVERYWHERE}` : `${weeks} weeks in. ${EVERYWHERE}`;
}

/**
 * What a chapter heading says about its own size.
 *
 * Digits rather than words, because this is a label beside a month name and not
 * a sentence. A month still running says how much of it is in so far, because
 * the number will move.
 *
 * @param count - How many entries the month holds.
 * @param current - True for the month today falls in.
 * @returns The label at the end of the chapter rule.
 */
export function chapterCount(count: number, current: boolean): string {
  if (current) return `${count} so far`;
  return count === 1 ? '1 entry' : `${count} entries`;
}

/** The mark that separates what happened from the day the gardener is standing in. */
export const TODAY_LABEL = 'Today';

/** What today says before anything has been filed against it. */
export const NOTHING_WRITTEN = 'Nothing written yet.';

/** What the whole book says on the first day, before there is anything in it. */
export const NOTHING_FILED = 'Nothing is filed yet. The season files itself here as it happens.';

/**
 * The label over the rule a failure changed.
 *
 * The design system's own words, from the diary entry card: "What happened, why,
 * and **what we changed**. The third line is what makes it a diary rather than a
 * log." It is a label rather than a sentence, so the step it is drawn at shouts
 * it and nothing here does.
 */
export const CHANGED_LABEL = 'What we changed';

/**
 * The badge over the headline of the year's first sprouting, flowering or
 * fruiting.
 *
 * The card's own words, and the card's own scope: "Sprouting, flowering,
 * fruiting." It says the fact and nothing about how the gardener should feel
 * about it, which is the same rule every other line in this file follows.
 */
export const FIRST_OF_THE_YEAR = 'First of the year';
