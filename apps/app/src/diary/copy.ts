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

/**
 * The headline of the entry that says a plant's sowing time ran out.
 *
 * **The second thing that ends a plant, and it ends one that never began.**
 * `nothingCameOf` above speaks for a plant the first autumn frost caught short
 * of a picking, which is a plant that was in the ground. This one speaks for a
 * plant that never got into it: every window the product would have sown it in
 * closed while it was still waiting, which is a fact about the calendar and the
 * crop's own record rather than about anything anybody did or failed to do.
 *
 * **Nobody is blamed and nothing is called a failure.** `voice-rules.html` bans
 * that word by name, and the melon this was measured on had a sowing window
 * three days wide with the soil eight degrees under its own germination minimum
 * on all three of them. So the subject is the time rather than the gardener, in
 * the same register `nothingCameOf` uses: past tense, and no article in front of
 * it.
 *
 * @param cropName - The crop's own name, as a gardener would say it.
 * @returns The headline.
 */
export function sowingTimeRanOut(cropName: string): string {
  return `Sowing time ran out for the ${cropName}`;
}

/**
 * The note under that headline, which carries the reason the engine wrote.
 *
 * **The engine's own day, never a second reading of it.** `sowingOutlookFor` is
 * what answers `shut`, and the day it names is a `SowWindow`'s own closing date,
 * which is the same date the sowing rules stop on and the same one the plant
 * list counts "it shut 46 days ago" from. Deriving it again here is how one
 * garden would come to carry two different last days for one crop.
 *
 * **One figure and one fact, and no second figure invented to keep the shape.**
 * The plant list's own card makes that rule for this refusal: there is a day the
 * window shut and there is the plant still standing outside it, and nothing else
 * about this is a number.
 *
 * @param on - The day the last sowing window shut, as `YYYY-MM-DD`.
 * @returns The note.
 */
export function sowingTimeRanOutNote(on: string): string {
  return `The last day it could have gone in was ${dayAndShortMonth(on)}, and it was still to plant.`;
}

/**
 * The rule that changed, on that entry.
 *
 * A rule the product really changed, which is what the failure variant is for.
 * `ruleSowDirect` and `ruleSowIndoor` both stop offering a sowing once every
 * window a crop's record states has closed, so the day this entry is filed is
 * the day the product stopped asking the gardener to sow it. It is narrower than
 * `STOPPED_PLANNING_WORK` on purpose: the plant is still in the garden and the
 * gardener may still do something with it next year, so claiming the whole plan
 * went quiet would be a wider statement than the code makes.
 */
export const STOPPED_PLANNING_A_SOWING = 'We stopped planning a sowing for it.';
