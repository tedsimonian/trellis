import { dayAndShortMonth } from '../day/calendar';
import { capitalised } from '../day/copy';
import { growingLeft } from '../season/copy';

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
 * How much growing the garden has left, under the title.
 *
 * **The sheet's own phrase, read from `season/copy.ts` rather than written a
 * second time.** The book and the season sheet are one lane drawn in two
 * directions, so they say the same thing about a morning in the same words; the
 * only difference here is that this one opens a sentence and so takes a capital
 * and a stop.
 *
 * **It said `Seven weeks in. Everything, everywhere.` until the captain's
 * playtest of 5 September 2026**, and both halves went for the same reason. The
 * count was a position stated against a length nothing on the screen named, and
 * `week 24 of 31` on the sheet beside it was the captain's own example of a
 * figure that tells a gardener nothing. The second sentence was the product
 * describing how it files rather than saying anything about the garden: one
 * book for the whole garden is still the rule the lane is built on, and it is a
 * property of the book that a gardener reads off the entries rather than a
 * claim the book has to make about itself.
 *
 * @param daysLeft - Days of growing still ahead, from `seasonPosition`.
 * @returns The line under the title.
 */
export function seasonProgressLine(daysLeft: number): string {
  return `${capitalised(growingLeft(daysLeft))}.`;
}

/**
 * Where a chapter sits against the day the gardener is standing in.
 *
 * Three rather than two, because the strip now opens a month the book has not
 * reached yet and the heading has to be able to say so. A month ahead is not a
 * month that happens to be empty: nothing is ever filed ahead of today, which
 * `closingsOf` and `endingsOf` each state in their own guard, so an empty month
 * ahead is the honest answer to the question rather than a gap.
 */
export type ChapterPlacing = 'behind' | 'current' | 'ahead';

/** What a month with nothing in it yet says, which is an answer and not a refusal. */
export const NOTHING_YET = 'Nothing yet';

/**
 * What a chapter heading says about its own size.
 *
 * Digits rather than words, because this is a label beside a month name and not
 * a sentence. A count that will still move is stated differently from one that
 * is settled, which is the rule the function has always drawn: a month still
 * running says how much of it is in so far, and so does a month still ahead.
 *
 * @param count - How many entries the month holds.
 * @param placing - Where the month sits against today.
 * @returns The label at the end of the chapter rule.
 */
export function chapterCount(count: number, placing: ChapterPlacing): string {
  if (placing === 'behind') return count === 1 ? '1 entry' : `${count} entries`;
  if (placing === 'ahead' && count === 0) return NOTHING_YET;
  return `${count} so far`;
}

/**
 * What pressing a chip on the strip does, said for a reader who cannot see it.
 *
 * The chip is a control and the design system publishes no pressable month chip
 * at all, so the name is an extension, marked here and staged in
 * `docs/design-requests/2026-09-11-months-a-gardener-can-open.md`. It says what
 * the press does rather than what the chip is, which is the rule every scrim
 * name in this product already keeps.
 *
 * @param month - The month's own name, as the chip's label spells it out.
 * @returns The control's accessibility name.
 */
export function openMonthLabel(month: string): string {
  return `Open ${month}`;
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

/**
 * The headline of the entry that says a crop was taken anyway.
 *
 * **The design system asks for this entry by name.**
 * `scenario-plant-list.html` writes it under the specimen that carries the
 * control: "Choosing it plants the crop and files the reason in the diary on the
 * day it was chosen, so when the frost takes it in October the diary already
 * says why. That is the product being honest twice rather than being right
 * once."
 *
 * Past tense and no article at the front, which is the register the other two
 * second-voice headlines are written in. The verb is the gardener's own act
 * rather than anything about the plant, because nothing has happened to the
 * plant yet: it was chosen, and that is the whole of what the day holds.
 *
 * Nobody is scolded and nothing is called a mistake. Plenty of gardeners sow
 * late on purpose, and the row that carried this reason offered the control
 * beside it rather than a warning.
 *
 * @param cropName - The crop's own name, as a gardener would say it.
 * @returns The headline.
 */
export function choseItAnyway(cropName: string): string {
  return `Chose the ${cropName} anyway`;
}

/**
 * What is added after the row's own reason, and it is an extension.
 *
 * The design system publishes the reason and asks for it to be filed, and it
 * publishes no closing sentence for the entry it is filed in. This is that
 * sentence, marked as an extension and staged in
 * `docs/design-requests/2026-08-25-a-crop-taken-anyway.md`.
 *
 * Two facts and no advice. The plan really does carry the crop, which is the
 * half a gardener cannot see from the plant list and the half that makes the
 * control real. And the crop may still come to nothing, which is what "will
 * struggle here" meant and is said plainly here so it is never said again.
 * `nothingCameOf` is the lane's own phrase for that ending, so the sentence
 * borrows it rather than coining a second way of saying it.
 */
const IN_THE_PLAN_ALL_THE_SAME = 'It is in the plan all the same, and it may come to nothing.';

/**
 * The note under that headline, which is the reason the gardener was shown.
 *
 * **Word for word, and never reworded.** The plant list's own rule for the group
 * that carries this control says a reason may not be restated: "The same
 * sentence the shortlist gave. Never reworded, or it reads as a different crop."
 * So the row's sentence is carried whole and the product adds one clause of its
 * own after it.
 *
 * @param reason - The struggle's own sentence, as the row drew it.
 * @returns The note.
 */
export function choseItAnywayNote(reason: string): string {
  return `${reason} ${IN_THE_PLAN_ALL_THE_SAME}`;
}

/**
 * The rule that changed, on that entry.
 *
 * The mirror of `STOPPED_PLANNING_A_SOWING` above, and it is a rule the product
 * really changed on the day: a crop chosen after every window for it had shut is
 * offered its sowing from the day it was chosen, which no other crop is. See
 * `insisted.ts` in the task engine.
 */
export const PLANNED_IT_ANYWAY = 'We planned it anyway.';
