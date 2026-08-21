import { dayAndShortMonth } from '../day/calendar';

/**
 * Every sentence the diary writes, in one file.
 *
 * The entries a gardener's own answers release come from the template
 * catalogue, in the gardener's own units. These are the words around them: the
 * title, the chapter headings and what the book says on a day nothing has been
 * filed.
 *
 * **One entry is written here rather than by a template, and it is the second
 * voice.** A plant the season ended without a harvest is not a job anybody did,
 * so no task was ever written for it and no template can speak for it. The
 * catalogue that declares the status says the diary is where it has to be
 * carried: `data/enums/planting_status.yaml` calls `failed` "died or never
 * produced. Terminal, and the diary must carry why". So the three lines the
 * design system's failure entry is made of are below, and nowhere else.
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

/**
 * The headline of the entry that says a plant came to nothing.
 *
 * **It states the outcome and never names the plant a failure.**
 * `voice-rules.html` bans that word by name, and the status behind this line is
 * a fact about a season rather than a verdict on a gardener: the plants that
 * reach it are the ones the first autumn frost caught before they came to a
 * picking, which nobody could have hurried.
 *
 * Past tense and no article at the front, which is the register every other
 * headline in the lane is written in.
 *
 * @param cropName - The crop's own name, as a gardener would say it.
 * @returns The headline.
 */
export function nothingCameOf(cropName: string): string {
  return `Nothing came of the ${cropName}`;
}

/** What that entry says where the day the plant went in is not on the record. */
const SEASON_ENDED_FIRST = 'The season ended before there was anything to pick.';

/**
 * The note under that headline, which is the why the catalogue asks for.
 *
 * Two facts and both of them are read off the record: the day the gardener put
 * it in, and that the season reached its end with the plant short of the stage
 * its own crop record carries a picking on. Nothing here is estimated and there
 * is no figure in it, so there is no measurement to render.
 *
 * @param sownOn - The day it went in, as `YYYY-MM-DD`, or null where the record
 *        does not carry one.
 * @returns The note.
 */
export function nothingCameOfNote(sownOn: string | null): string {
  if (sownOn === null) return SEASON_ENDED_FIRST;
  return `It went in on ${dayAndShortMonth(sownOn)} and the season ended before there was anything to pick.`;
}

/**
 * The rule that changed, which is the third line of the failure entry.
 *
 * The design system's card is explicit that this line is what earns the surface
 * its name, and it has to be a rule the product really changed. This one is:
 * every generator rule in `packages/task-engine` is gated on a planting still
 * being active, so the day the season ends a plant is the day the product stops
 * asking anything of it. Saying so is the difference between a diary and a plant
 * quietly dropping out of the plan.
 */
export const STOPPED_PLANNING_WORK = 'We stopped planning work for it.';
