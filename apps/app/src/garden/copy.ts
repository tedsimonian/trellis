import {
  formatMeasurement,
  type Exposure,
  type Measurement,
  type UnitPreferences,
} from '@trellis/domain';
import type { CapacityBasis } from '@trellis/task-engine';

import { dayAndShortMonth } from '../day/calendar';
import { countWord, countWordCapitalised } from '../day/copy';
import { bearingFromDegrees } from '../onboarding/answers';
import { BEARING_WORD } from '../onboarding/copy';
import type { GroupState } from './group';

/**
 * Every sentence the Garden tab writes, in one file, and the one surface drawn
 * before the tab bar that says the garden could not be reached.
 *
 * The same arrangement `day/copy.ts` is in, and for the same reason:
 * `eslint.config.mjs` names both files in the folk-measure and hardcoded-unit
 * gates, so a dimension written here has to be a number and a unit and the unit
 * has to come from the gardener's own setting rather than from the sentence.
 * This screen is the densest surface in the product for real-world
 * measurements, which is exactly where a folk measure would be most tempting and
 * would do the most damage.
 *
 * Nothing here counts anything the gardener could be blamed for and nothing here
 * congratulates. The Tasks screen owns the ending that says you are finished,
 * and a second one on this screen would be praise for pressing a button.
 */

/** The heading over the whole garden, which is what the index is called. */
export const GARDEN_HEADING = 'The garden';

/**
 * What the agent says when it cannot reach the garden a gardener already has.
 *
 * Drawn before the tab bar rather than on it, which is the one surface in this
 * file that is not the Garden tab. It is here because it is a sentence about
 * somebody's garden, and because this file is the one the folk-measure gate
 * already reads for that subject.
 *
 * The heading is what the agent could not do, in its own voice, and the sentence
 * under it says what is still true. Neither names a code, a service or a
 * network, because none of those is a thing a gardener can act on, and
 * `voice-rules.html` bans the words a platform would use for them.
 *
 * **It never offers to set a garden up.** That is the whole point of the
 * surface: nothing has been read, so nobody knows whether this gardener has a
 * garden already, and a second garden written beside their first one is the one
 * mistake with no way back from it. Setting up needs the network anyway, for the
 * gardener's own climate and their first forecast, so a phone that cannot reach
 * the garden could not have finished setting one up either.
 */
export const COULD_NOT_REACH_YOUR_GARDEN = 'I could not reach your garden.';

/** The line under it: what is safe, in the two facts that are true either way. */
export const YOUR_GARDEN_IS_SAFE =
  'Everything in it is still there. I will try again when you are back in range.';

/**
 * The heading over a read the database answered and this build cannot use.
 *
 * A different heading rather than the same one, because the two are not degrees
 * of one thing. Reaching is what a phone does and opening is what this app does,
 * so a heading that says the garden could not be reached is a claim about the
 * network, and on this case the network did everything asked of it. See
 * `garden/read-failure.ts`.
 */
export const COULD_NOT_OPEN_YOUR_GARDEN = 'I could not open your garden.';

/**
 * The line under it: what is safe, and that waiting is not the answer.
 *
 * It says outright that trying again will not help, because the card it is drawn
 * on carries no control at all and a gardener reading a bare statement has to be
 * told why there is nothing to ask again rather than left to work it out. It is
 * a claim about the card and not about the screen, which carries the way off it:
 * signing out is the floor under this surface, which is `way-out.ts`.
 */
export const YOUR_GARDEN_IS_UNTOUCHED =
  'Your garden is safe and nothing in it has changed. Something is wrong at my end, and trying again today will not put it right.';

/**
 * The heading over trouble at our end that another try might get past.
 *
 * _just now_ is the whole of the difference from the heading above it, and it is
 * carrying the one fact that separates the two: the same read is worth making
 * again in a moment. A schema cache that has not loaded, a pooler with no
 * connection to hand over, a session the client has not refreshed yet and a
 * table a migration has not reached are all ours, and the heading above states
 * outright that nothing will move today, which is more than this one knows.
 */
export const COULD_NOT_OPEN_YOUR_GARDEN_JUST_NOW = 'I could not open your garden just now.';

/**
 * The line under it: whose trouble it is, and that another try is worth making.
 *
 * It keeps the first clause the case above it keeps, because that clause is true
 * as a property rather than as reassurance: this is a read, it writes nothing,
 * and a garden that could not be read is a garden standing perfectly well behind
 * the screen. Where it parts from that one is the second clause, which invites
 * the press rather than saying waiting will not help, and it names no range,
 * because nothing about this case is a claim about where the gardener is
 * standing. See `garden/read-failure.ts`.
 *
 * **It promises nothing about the trouble clearing**, because on one of the
 * shapes that reach this case it may not: a table missing from the schema cache
 * is a cache catching up with a migration and equally a table that is not there,
 * and the app cannot tell which. Saying the press is worth making is true of
 * both; saying the trouble passes is true of only one.
 */
export const YOUR_GARDEN_IS_SAFE_AND_WORTH_ASKING_AGAIN =
  'Your garden is safe and nothing in it has changed. Something is wrong at my end, and it is worth asking again.';

/** The heading over a garden that was read and a forecast that was not. */
export const COULD_NOT_CHECK_YOUR_WEATHER = 'I could not check your weather.';

/**
 * The line under it: narrower than the others, because more is known.
 *
 * The garden is read and every row of it is in hand; the one thing missing is the
 * sky, and the sky is what the plan over the garden is built from. So this is the
 * one case that says what is already true rather than only what is safe.
 */
export const YOUR_GARDEN_IS_HERE_AND_THE_PLAN_IS_NOT =
  'I have your garden. I could not reach the forecast, so there is no plan over it yet. I will try again when you are back in range.';

/**
 * The one control on that card, where there is one at all.
 *
 * The card's only one rather than the screen's: the way off the screen stands
 * under the card on every case, and it is `way-out.ts`.
 */
export const TRY_YOUR_GARDEN_AGAIN = 'Try again';

/**
 * What that control says while the read it started is still in the air.
 *
 * The verb form of the label beside it, which is how every working label in this
 * product is written: the caller swaps the words and the control draws the mark.
 * It is measured against the narrowest control it is drawn in by
 * `ui/working-label-fits.test.ts`, like the rest of them.
 */
export const TRYING_YOUR_GARDEN_AGAIN = 'Trying again...';

/**
 * The word in the pill at the right of the garden index's bar.
 *
 * The design system's own label, which is not the heading: the heading names the
 * place and this names the shape the place is drawn in. `garden-scale.html`
 * draws both in the same bar and spells them differently for that reason.
 */
export const AT_THE_INDEX = 'Index';

/** The word in the pill that steps back up from a space to that index. */
export const UP_TO_GARDEN = 'Garden';

/**
 * The heading over the jobs open on one plant.
 *
 * One word, because it names the list under it and nothing else. It read
 * `Asking today` until 11 September 2026, which is the design system's own label
 * and headed the shortlisted drawing on a space until 3 September 2026; the
 * captain played the plant screen that day and asked for "something more concise
 * and simple such as 'Tasks'", which is also the word on the tab the same jobs
 * are handed over on, so a gardener meets one name for one thing.
 *
 * The `today` it drops is not lost, because the list really is today's: what is
 * open on this plant is whatever the day released, and the heading over a list of
 * jobs saying the day it is about is the sentence explaining the row above it
 * that the settings work took off every other surface in this product.
 *
 * An extension, staged with the rest of this screen in
 * `docs/design-requests/2026-09-11-a-plant-that-says-where-it-is.md`.
 */
export const TASKS = 'Tasks';

/**
 * What a plant's own screen says where nothing is open on it.
 *
 * Said rather than left blank, because a heading over nothing reads as a screen
 * that failed to load, and a gardener who tapped a plant to find out how it is
 * doing has been answered: it is fine, and there is nothing to go out for.
 *
 * An extension. The design system draws no screen for one plant, so every string
 * on it is one; see
 * `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
 */
export const NOTHING_ASKING_FOR_THIS_PLANT = 'Nothing is asking for this one today.';

/**
 * What opens the flow that adds a space, on both surfaces that offer it.
 *
 * The card among the cards of the garden overview, and the control in the row
 * under a garden of one space. One string, because it is one job: the two are
 * told apart by where they are drawn rather than by how they read, which is the
 * same reading `ADD_A_PLANT` below is written against.
 */
export const ADD_A_SPACE = 'Add a space';

/**
 * The control under the roll call of what is growing here, which adds one plant.
 *
 * `scenario-add-planting.html` settles the string and the component together on
 * 17 August 2026, and it is built out of the label above it with the noun this
 * product already uses for one thing growing in a container. It sits beside that
 * label because both name what they add and both are verbs a gardener would say,
 * and because the two are told apart by where they are drawn rather than by how
 * they read: the add card is a dashed box in a row that scrolls sideways, and
 * this is the outlined control standing alone in the space's own column.
 *
 * It is also the title of the bar over the refusal a spent plan draws, which is
 * that card's own rule: the bar is titled with the thing the gardener pressed.
 *
 * **It names a third control from 11 September 2026, at the foot of one
 * container's own screen**, which is the door the captain asked for that day:
 * "then be able to add plants to that container". One word rather than two,
 * because the act is the same act and where it is drawn is what says which
 * container the plant is going into. `garden-containers.html` draws no control
 * at all on that screen, so the placement is an extension and is staged in
 * `docs/design-requests/2026-09-11-a-container-you-can-add-a-plant-to.md`.
 */
export const ADD_A_PLANT = 'Add a plant';

/**
 * What a bed's own settings screen is called.
 *
 * The captain played the space view on 11 September 2026 and asked for the block
 * at the foot of it to go: "Remove the 'This space', and put all of those
 * options into a settings view, and show a gear icon in the top right corner
 * that opens the settings for that garden space." So the block that carried the
 * purpose row, the naming rows and the row into the settings screen is gone, and
 * the gear in the bar is the one way in.
 *
 * It is the name of that surface rather than the title of every drawing of it:
 * the bar over the live screen carries the bed's own name, because a screen about
 * one bed is named for the bed, and this is what that bar reads where the bed
 * cannot be found. `CONTAINERS` is the same word one level down.
 *
 * It is one word because that is what the same playtest asked of every heading a
 * settings surface draws: "Keep setting headers simple and concise for example
 * 'Environment'. Do this for all settings headers going forward, even outside of
 * the garden space." The screen was titled `What I plan this bed against` until
 * that day, which was the heading of its own first group standing in for a name.
 *
 * `apps/app/src/you/copy.test.ts` is where that rule is kept rather than
 * remembered: it holds every row name, every group heading and every screen title
 * this product writes for itself to the same three rules, and this word is in it.
 * A title a gardener typed cannot be in a list of strings, which is why the bar
 * that reads a bed's own name is not.
 */
export const SETTINGS = 'Settings';

/**
 * What a screen reader says in place of the gear.
 *
 * A glyph with no word beside it carries a label instead, which is the rule
 * `BackControl` already keeps one bar over.
 */
export const SETTINGS_FOR_THIS_SPACE = 'Settings for this space';

/**
 * What one row of the naming block is, under the name standing on it.
 *
 * The row's caption is the question its heading answers. The design system's
 * naming card writes both of these and builds them out of the inputs card's own
 * question, "so the two screens ask one question in one voice".
 *
 * @param noun - What the thing is: a space, or a container's own kind.
 * @returns The caption.
 */
export function whatYouCall(noun: string): string {
  return `What you call this ${noun}`;
}

/**
 * What a screen reader says of a naming row, which states no destination itself.
 *
 * The verb and then the answer being changed, which is the shape every hint on
 * this tab takes. It is also what the edit control beside a space's own title
 * says, because that control and the row are one door into one question: see
 * `spaceNameRow` in `naming.ts`.
 *
 * @param noun - What the thing is: a space, or a container's own kind.
 * @returns The hint.
 */
export function changeWhatYouCall(noun: string): string {
  return `Change what you call this ${noun}`;
}

/**
 * The control that closes the naming screen.
 *
 * "A verb the gardener would say, which is the rule for every label. Not Save,
 * not Rename, and not Change the name, which tells a gardener they may change a
 * thing while they are changing it."
 */
export const CALL_IT_THAT = 'Call it that';

/**
 * The control that closes the count screen.
 *
 * The counting panel records nothing per press, so a screen that asks a count
 * again needs a verb to close on, and this is `CALL_IT_THAT`'s own rule applied
 * to a number: a verb the gardener would say. Not Save, and not Change the
 * count, which tells a gardener they may change a thing while they are changing
 * it.
 */
export const THAT_IS_HOW_MANY = 'That is how many';

/**
 * The line under that control while the field holds nothing.
 *
 * The controls card asks for a line beneath every shut control saying why it is
 * shut, and this is the diary composer's *There is nothing to keep yet* in the
 * verb of this screen.
 */
export const NOTHING_TO_CALL_IT_YET = 'There is nothing to call it yet.';

/** The heading where the thing inside the bed this screen was opened on has gone. */
export const NO_NAME_HEADING = 'That is not in this bed any more';

/** The line under it, in the same shape as the three above. */
export const NO_NAME_SENTENCE =
  'It went while this screen was opening, so there is nothing here to name. The bed itself and everything else in it are untouched.';

/**
 * How much of the cap a name has used, drawn beside the field.
 *
 * "The counter from the first character rather than near the end, because a
 * counter that arrives late is a surprise." The same fraction the setup step
 * counter draws, which is why it is two numbers and the word between them rather
 * than a figure counting down.
 *
 * Two bare numbers and no unit, so the hardcoded-unit gate over this file has
 * nothing to catch: a character is not a measurement of the garden.
 *
 * @param used - How many characters stand in the field.
 * @param cap - The longest name the field takes.
 * @returns The counter.
 */
export function nameCounter(used: number, cap: number): string {
  return `${String(used)} of ${String(cap)}`;
}

/**
 * What a screen pushed over this tab says when the answer it is drawn from is
 * absent.
 *
 * Three of them can be reached with nothing to draw, and all three used to
 * answer `null`: a bar-less, wordless page whose only way off was the system
 * back gesture. That is the same empty fragment `MissingAnswer` in
 * `ui/onboarding.tsx` was written for at step 1c and step 6 of setting up, with
 * the bar taken off as well, and the walkthrough of 19 August 2026 met it four
 * times before anybody named it.
 * `component-states.html`'s ruled late card is what a failure the app has to
 * say is drawn in, so that is what each of them draws instead.
 *
 * Each is a fact and never a blame, none names a route, a store or an
 * identifier, and none offers an action: the way back is already in the bar
 * over it, and `GardenOutOfReachScreen` states that rule the other way round.
 * The reason a maintainer needs is a line in the log rather than a line here.
 * See `missing-answer.ts`.
 */
export const NO_WEEK_HEADING = 'I have not asked how much time you have';

/** The line under it: what is missing, and what is still true regardless. */
export const NO_WEEK_SENTENCE =
  'How much time your week holds is what decides how much I offer, and I will not guess at it. Everything you already have is untouched.';

/** The heading where the space this screen was opened on has gone. */
export const NO_SPACE_HEADING = 'That space is not here any more';

/** The line under it, which says what the loss did and did not take with it. */
export const NO_SPACE_SENTENCE =
  'It went while this screen was opening, so there is nothing here to change. The rest of your garden is untouched.';

/**
 * What each target of the counted field does, for a screen reader.
 *
 * **Two extensions to the design system, marked as such.** The counting panel on
 * `component-inputs.html` draws two glyphs and writes no words for them, and
 * `component-controls.html` requires a label on every icon-only control. Both
 * are built from the words the system already counts in: `One` is the first of
 * the four answers step 3 offers to a count.
 */
export const ONE_FEWER = 'One fewer';
export const ONE_MORE = 'One more';

/** The way back off the screen a naming row opens. The glyph carries no word of its own. */
export const BACK_FROM_NAME = 'Back';

/** The same, off the screen the row at the foot of the space opens. */
export const BACK_FROM_SETTINGS = 'Back';

/** The same, off the screen the resting row opens. */
export const BACK_FROM_RESTING = 'Back';

/** The same, off the list of what there is in a bed to plant in. */
export const BACK_FROM_CONTAINERS = 'Back';

/** The same, off the two screens that correct how much sun a bed gets. */
export const BACK_FROM_SUN = 'Back';

/** The same, off one of the four bands a container's own answer is given in. */
export const BACK_FROM_CONTAINER_ANSWER = 'Back';

/** The same, off the screen one plant opens. */
export const BACK_FROM_PLANT = 'Back';

/** The same, off the screen the setup control and the settings row both open. */
export const BACK_FROM_SETUP = 'Back';

/** The two groups the garden index sorts its spaces into. */
export const NEEDS_YOU_TODAY = 'Needs you today';
export const GROWING_QUIETLY = 'Growing quietly';

/** What a row in the quiet group says instead of a deadline it does not have. */
export const NOTHING_DATED = 'Nothing dated';

/**
 * How many spaces there are and how much is in them.
 *
 * @param spaces - How many spaces the gardener has.
 * @param plantings - How many plantings across all of them.
 * @returns The line under the garden heading.
 */
export function gardenMeta(spaces: number, plantings: number): string {
  return `${String(spaces)} spaces · ${plantingsCounted(plantings)}`;
}

/**
 * How many plantings something holds, in digits.
 *
 * Digits rather than a word, which is the reading the garden heading's own line
 * already takes: `7 spaces · 31 plantings` on `garden-scale.html`, and
 * `Open ground · 9 plantings` on the index row underneath it. The two are one
 * count of one thing said twice, so they are written once here.
 *
 * @param plantings - How many there are.
 * @returns The count and its noun.
 */
export function plantingsCounted(plantings: number): string {
  return `${String(plantings)} ${plantings === 1 ? 'planting' : 'plantings'}`;
}

/**
 * How many crops an index row could not name, as the last item of its own list.
 *
 * The captain settled the rule on 21 August 2026: a row names what fits whole
 * and counts the rest, and no crop name is ever cut in half. This is the
 * counted end of it, and it goes through `andList` like any other last item, so
 * the row reads `lettuce, radish and 1 more`.
 *
 * It counts crops rather than plantings, because it is the tail of a list of
 * crops and a gardener reading `and 1 more` after two crop names is being told
 * how many more crops there are. `plantingsCounted` is the other count on this
 * line and it answers a different question; see `heldIn` in `./rows`, which is
 * the only place both are reached from.
 *
 * @param crops - How many were left off the list.
 * @returns The last item of the list.
 */
export function cropsNotNamed(crops: number): string {
  return `${String(crops)} more`;
}

/**
 * Which way a space faces, in the one word its meta line carries.
 *
 * The compass's own vocabulary rather than a second one, read back off the
 * bearing the gardener picked while setting up still asked for one. A space
 * whose gardener said they were not sure has no bearing stored and so has no
 * word here, which is the honest answer: the line states what it was told and
 * never a guess.
 *
 * @param degrees - The bearing stored on the space, or undefined where there is none.
 * @returns The word, or null where the space has never been asked or answered.
 */
export function spaceAspect(degrees: number | undefined): string | null {
  const bearing = bearingFromDegrees(degrees);
  return bearing === null ? null : BEARING_WORD[bearing];
}

/**
 * What separates one fact from the next, on a meta line and on a caption alike.
 *
 * A middot with a space either side, which is the join `garden-plot.html` draws
 * both of its own with.
 */
const CAPTION_JOINER = ' · ';

/**
 * What separates one crop from the next inside a container's own caption.
 *
 * A comma, which is what the card writes: `garden-plot.html` and
 * `screens-at-every-width.html` both draw `Bed one · lettuce, radish`, so the
 * middot above marks where the container's name ends and this marks where one
 * crop ends. Two separators rather than one, and the difference is what the
 * caption is made of: a name and its contents on one side, a list on the other.
 *
 * `plot.ts` is the only reader, and it wrote a middot padded with two spaces
 * each side until 2026-08-20. See `tallyOf` for what that cost.
 */
export const TALLY_JOINER = ', ';

/**
 * How the meta line states the sun, in the card's own words.
 *
 * `garden-plot.html` writes `6 h sun`, and it is that short for a reason: this
 * line shares an app bar with a back control that takes 98dp out of it, so the
 * difference between this and the spelled-out phrase is the difference between
 * one line and two. Hours are not a unit setting, because the word is the same
 * in both systems, so nothing here goes through `formatMeasurement`.
 */
const SUN_UNIT = 'h sun';

/**
 * What a space is, under its name.
 *
 * Three facts, and every one of them is something the gardener told us: where it
 * is, which way it faces and how much sun it gets. Sun is stated in hours, in
 * the card's own short form; see `SUN_UNIT`.
 *
 * **A fact nobody gave is left off rather than guessed at**, which is already
 * true of the bearing and is true of the sun since 12 September 2026: a gardener
 * who answered `not_sure` at question three has no figure stored, so this line
 * names two facts rather than stating a third they never gave. The bed's own
 * settings row is where that answer is read back in the words it was pressed in.
 *
 * The figure and not the band, because the card publishes the short form and the
 * bar this line sits in shares 98dp with a back control; the band's own words
 * belong on the settings row, which has a line to itself.
 *
 * **Three and not four, because the drawing carries three.** `garden-plot.html`
 * writes `Outdoors · two raised beds · south · 6 h sun` in prose and draws it
 * in a bar with no back control in it; the prototype's own drawing of the screen
 * a gardener actually opens writes `Outdoors · south · 6 h sun` in a bar the
 * back control shares. Where a card's words and its own drawing disagree the
 * drawing wins, because the drawing is the claim about what the screen looks
 * like. Four facts beside that 98dp pill wrapped onto a second row and took the
 * whole screen down with them, which is finding 12 of the fifth walkthrough and
 * finding 7 of the fourth. Captain's decision, 20 August 2026.
 *
 * What is in it is the fact that goes, because it is the only one of the four
 * with somewhere else to be said in words: `SpaceView.containers` states it over
 * the block that names every container. The other three are nowhere else at
 * all.
 *
 * **The aspect is here because it is nowhere else.** `garden-plot.html` takes
 * the words out of the drawing and says where they go instead: "The space's own
 * aspect is not a caption at all: the app bar already carries it." This line is
 * that app bar. Until 2026-08-14 it carried three of the four parts and dropped
 * the bearing, and with the sun path undrawn as well a gardener had no way at
 * all to learn which way their own bed faced.
 *
 * @param exposure - Outdoors, in a greenhouse, or indoors, in the gardener's words.
 * @param aspect - Which way it faces, in one word, or null where the gardener
 *        said they were not sure. A space that answered nothing says nothing.
 * @param sunHours - The hours somebody counted, or undefined where nobody has
 *        watched the bed. The same rule as the bearing beside it.
 * @returns The line under the space's name.
 */
export function spaceMeta(
  exposure: string,
  aspect: string | null,
  sunHours: number | undefined,
): string {
  const sun = sunHours === undefined ? null : `${String(sunHours)} ${SUN_UNIT}`;
  const parts = [exposure, aspect, sun];
  return parts.filter((part) => part !== null).join(CAPTION_JOINER);
}

/**
 * The heading over the list of plants in one bed, wherever that list is drawn.
 *
 * That is the opened space, and the add-a-plant view since 11 September 2026:
 * `ui/garden/plants-list.tsx` is the one drawing and this is the one heading, so
 * the two surfaces cannot come to name the same question two ways.
 *
 * An extension, marked as one. It headed the panel a shortlisted space folded
 * its chips into until 3 September 2026, when the chips, the fold and the
 * drawing over them all went; the words are unchanged, because the question they
 * ask is the one the list under them answers and it is now asked on every bed
 * rather than on the largest ones.
 *
 * It names what is under it rather than counting anything, which is the whole of
 * why it survived the chips: a count beside a list a gardener can see the whole
 * of is the crowding this tab was made to remove.
 *
 * Staged in `docs/design-requests/2026-08-25-nothing-a-gardener-builds-is-capped.md`,
 * again in `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`, and
 * again in `docs/design-requests/2026-09-11-an-add-plant-view-that-reads.md`.
 */
export const WHAT_IS_GROWING_HERE = 'What is growing here';

/**
 * What a screen reader says of a plant card, which names no destination itself.
 *
 * **An extension to the design system, marked as one.** The card carries a
 * chevron and the chevron says only that there is somewhere to go, so the hint
 * is what says where. It is the shape every other hint on this tab takes, which
 * is the verb and then what is behind the press.
 *
 * It was written for a ruled row that carried no mark at all, and the card that
 * replaced that row on 11 September 2026 carries one; the words did not move,
 * because a mark saying a press leads somewhere and a sentence saying where it
 * leads are two different things and the second was always this one's job.
 *
 * Staged in `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`,
 * and again in
 * `docs/design-requests/2026-09-11-a-space-that-opens-its-own-settings.md`.
 */
export const SEE_HOW_THIS_PLANT_IS_DOING = 'See how this plant is doing';

/**
 * What a screen reader hears of the badge beside a plant's name.
 *
 * The badge itself draws the figure alone, because the heading over the list
 * has already said what is being counted and repeating the noun on every card
 * would put the word `plants` down the whole column. A screen reader has no
 * column to crowd and reads one card at a time, so it is given the noun the
 * sighted gardener reads off the heading.
 *
 * **Digits rather than `countWord`**, which is the one place on this tab that
 * parts from the spelling rule: the badge draws digits, and a badge reading 40
 * that a screen reader calls forty plants is one fact stated two ways.
 *
 * An extension, staged in
 * `docs/design-requests/2026-09-11-a-space-that-opens-its-own-settings.md`.
 *
 * @param count - How many plants of the crop are standing.
 * @returns The figure and the noun that agrees with it.
 */
export function plantCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'plant' : 'plants'}`;
}

/**
 * Where one plant stands, as the line under its own screen's title.
 *
 * The bed and the thing in it, both, whatever else the bed holds. It named the
 * container only on a bed of more than one record until 11 September 2026, on
 * `containerNameUnder`'s own reading that a bed of one record is the container,
 * and the captain played it and reported the opposite: "it is hard to read what
 * container it is in and what garden space it is apart of". A bed of one record
 * is the container to somebody who described it and is a gap to everybody else,
 * so `containerStoodIn` is what this line reads now and the elision is kept for
 * the two lists that really are drawn under a heading naming the bed.
 *
 * A container nobody named still has a name, because setting up derives one from
 * the kind and the count, so a gardener who typed nothing reads `three grow
 * bags` rather than a gap. Null is the bed not holding the container at all.
 *
 * The bed is named even though the gardener arrived from it, because a pushed
 * screen has to stand on its own: the bar over it carries the plant, and a
 * gardener who left the app on this screen and came back to it has nothing else
 * to tell them which of four beds they are looking into.
 *
 * The same joiner and the same order as the line under a space's own name, which
 * is the widest fact first and the narrowest last.
 *
 * An extension, staged with the rest of the plant screen in
 * `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
 *
 * @param spaceName - What the gardener calls the bed.
 * @param container - What they call the thing in it, or null where the bed does not hold it.
 * @returns The line.
 */
export function plantStandsIn(spaceName: string, container: string | null): string {
  return container === null ? spaceName : [spaceName, container].join(CAPTION_JOINER);
}

/**
 * What a screen reader says of the row on a plant's own screen that opens the
 * settings of the container it stands in.
 *
 * **An extension to the design system, marked as one.** The captain asked for
 * container settings on this screen on 11 September 2026, and the row reaches
 * the screen that already answers them rather than drawing a second copy of it.
 * It is the shape every other hint on this tab takes, which is the verb and then
 * what is behind the row.
 *
 * Staged in `docs/design-requests/2026-09-11-a-plant-that-says-where-it-is.md`.
 */
export const SEE_WHAT_THIS_CONTAINER_IS = 'See what this container is';

/**
 * The control that opens the form for adding plants to a group.
 *
 * The captain's own words of 11 September 2026: "a button to 'add more' instead
 * of a plus and minus". It replaces the stepper's plus, and the form behind it
 * replaces what the stepper could never do, which is say what adding that many
 * would do to the container before it is committed.
 *
 * Staged in `docs/design-requests/2026-09-11-a-plant-that-says-where-it-is.md`.
 */
export const ADD_MORE = 'Add more';

/**
 * The question the form asks, and the title of the screen it is asked on.
 *
 * `HOW_MANY` with the word that makes it a question about a change rather than
 * about a total, because the group already has a count and this form only ever
 * adds to it. No question mark, which is the rule every label in this product
 * keeps since the captain's playtest of 5 September 2026.
 */
export const HOW_MANY_MORE = 'How many more';

/** The way back off the form, which is the plant it was opened from. */
export const BACK_FROM_ADD_MORE = 'Back';

/**
 * The control that commits the form.
 *
 * `THAT_IS_HOW_MANY`'s own rule said about a change rather than about a total: a
 * verb the gardener would say, and never Save, and never Change the count.
 */
export const THAT_IS_HOW_MANY_MORE = 'That is how many more';

/**
 * What a container has room for, as one sentence, on either surface that says it.
 *
 * Two surfaces state what a container makes of a number: the form behind
 * `Add more` on a plant, and the row on the list a plant is chosen from. They
 * are one vocabulary rather than two, because a gardener who reads a figure on
 * one and a differently worded figure on the other has no way to tell a
 * different wording from a different answer.
 *
 * **The figure names the fact it was counted from**, which is the captain's own
 * ask of 11 September 2026: a gardener has to "know how many they can plant
 * based on the container restrictions and the plant guide", and a bare number
 * says how many and never why, so somebody who reads three cannot tell a bed
 * with ground for three from three grow bags holding one each. `at its own
 * spacing` is the crop's own planting guide dividing the ground the gardener
 * measured, and `one in each` is the container answering out of its own count,
 * because a pot and a bag state no ground to divide. Both are `Capacity.basis`
 * said in words, so neither is a claim this file makes about the garden.
 *
 * A total `Record` over `CapacityBasis` so a third basis is a compile failure
 * until somebody has said what a gardener reads for it, which is the shape every
 * other closed vocabulary in this product is drawn through.
 *
 * Digits rather than spelled figures, on the `Quantity` row's own precedent: a
 * count of plants in one container is a figure a gardener reads off a settings
 * row, and a bed can hold enough of a small crop that a spelled count would be a
 * paragraph.
 *
 * The container is not named in it, because both surfaces have named it already:
 * the form's own line says which bed and which container this is, and the row
 * stands on a list opened from the container it counts.
 */
const ROOM_BY_BASIS: Readonly<Record<CapacityBasis, (room: number) => string>> = {
  the_ground_at_its_spacing: (room) =>
    `Room for ${String(room)} ${room === 1 ? 'plant' : 'plants'} here, at its own spacing.`,
  one_for_each_container: (room) =>
    `Room for ${String(room)} ${room === 1 ? 'plant' : 'plants'} here, one in each.`,
};

/**
 * The same, where the container is already at what it holds.
 *
 * A sentence of its own rather than the one above at nought, because "Room for
 * 0 plants" is a figure that reads as one that failed to arrive rather than as
 * an answer, which is the same reading `plantsInThemValue` makes one screen
 * along. Each still names its own basis, so the two surfaces agree about why a
 * full container is full as well as about that it is.
 */
const NO_ROOM_BY_BASIS: Readonly<Record<CapacityBasis, string>> = {
  the_ground_at_its_spacing: 'No room left here at its own spacing.',
  one_for_each_container: 'No room left here, they are already shared.',
};

/**
 * What the press would leave standing in the container.
 *
 * The form's own half of the answer and never the row's: a form asks about a
 * figure the gardener typed, so it can close on what that figure would make, and
 * a row carries no typed number at all, because `plantCountFor` derives what the
 * press really plants.
 *
 * @param total - What the group would stand at.
 * @returns The sentence.
 */
function thatWouldMakeLine(total: number): string {
  return `That would make ${String(total)}.`;
}

/**
 * What either surface says where the container will not hold what is asked.
 *
 * **A warning is never a refusal**, which is the rule the whole capacity
 * judgement is built on: the app may say a plant is a poor fit or a container is
 * tight, and must still let the gardener plant it. The control stays live and
 * this is the sentence that says so, so a gardener is never left reading a
 * figure and guessing whether the product will take their answer.
 *
 * It names no count and no act, so it reads the same beside a form adding more
 * to a group and beside a row planting a crop for the first time. It read `You
 * can add more anyway` until 12 September 2026, when the row began stating a
 * room figure of its own and the form's act stopped being the only one this
 * promise had to cover.
 */
export const PLANT_HERE_ANYWAY = 'You can plant here anyway.';

/**
 * What the form says where the container has room to spare.
 *
 * @param room - How many plants of this crop the container has ground for.
 * @param total - What the group would stand at.
 * @param basis - Which fact that figure was counted from.
 * @returns The sentence.
 */
export function roomHereLine(room: number, total: number, basis: CapacityBasis): string {
  return `${ROOM_BY_BASIS[basis](room)} ${thatWouldMakeLine(total)}`;
}

/**
 * What the form says where the container is already at what it holds.
 *
 * @param total - What the group would stand at.
 * @param basis - Which fact the container's own count was taken from.
 * @returns The sentence.
 */
export function noRoomHereLine(total: number, basis: CapacityBasis): string {
  return `${NO_ROOM_BY_BASIS[basis]} ${thatWouldMakeLine(total)} ${PLANT_HERE_ANYWAY}`;
}

/**
 * What the form says where there is room for some but not for this many.
 *
 * `roomHereLine` with the sentence that says the control still stands, because
 * the figure a gardener is reading is the same figure either way and the only
 * thing that has changed is whether what they typed fits inside it. Written once
 * here rather than joined at the two call sites, so the two crowded sentences
 * this product can say are one sentence with one space in it.
 *
 * @param room - How many plants of this crop the container has ground for.
 * @param total - What the group would stand at.
 * @param basis - Which fact that figure was counted from.
 * @returns The sentence.
 */
export function crowdedHereLine(room: number, total: number, basis: CapacityBasis): string {
  return `${roomHereLine(room, total, basis)} ${PLANT_HERE_ANYWAY}`;
}

/** A container with nothing left, which is what a count of nought reads. */
const NO_ROOM_LEFT = 0;

/**
 * How much room this container has for this crop, as a row on the list says it.
 *
 * The form's own two sentences without the half only a form can say, which is
 * what one voice costs each surface: the row names the same figure and the same
 * basis in the same words, and states no total, because there is no typed number
 * for one to be about.
 *
 * A statement and never a refusal, for the reason the form's own sentences are:
 * the row that carries it also carries the control that adds the crop, so a full
 * bed says it is full, says the press still stands, and takes the press.
 *
 * It reads `capacityFor` and so cannot disagree with the plant view's own
 * `addMoreForm` about one container: both divide the container between the
 * plantings standing in it, and this one counts the planting the press is about
 * to write, which is the count that form reads off the garden once it has.
 *
 * @param count - How many plants the container has room for, which may be nought.
 * @param basis - Which fact that figure was counted from.
 * @returns The note, as one line under the crop's own name.
 */
export function roomOnTheRowLine(count: number, basis: CapacityBasis): string {
  if (count > NO_ROOM_LEFT) return ROOM_BY_BASIS[basis](count);
  return `${NO_ROOM_BY_BASIS[basis]} ${PLANT_HERE_ANYWAY}`;
}

/**
 * What the form says where the crop's own record does not name this kind of
 * container at all.
 *
 * No figure in it, which is `capacityFor`'s own rule about its count: "Read
 * `holdsTheCrop` beside it, and state the figure only where that is true". A
 * container the crop does not go in is still a container of some area, so the
 * arithmetic answers, and stating it would be the product telling a gardener how
 * many of something will fit somewhere it has just said it will not grow.
 *
 * The row on the list states nothing at all in this case rather than borrowing
 * this sentence, because the condition marks already on that row say which gate
 * is unmet and say it about the crop rather than about one container. The form
 * draws no marks, so it is the surface that has to say it in words.
 *
 * @param cropName - The crop's own name.
 * @returns The sentence.
 */
export function noCountForTheKindLine(cropName: string): string {
  return `${cropName} does not go in a container like this one, so I cannot say how many more will fit.`;
}

/**
 * What the form says where the container is not deep enough for the crop.
 *
 * The second of the two hard gates, said in its own words rather than folded
 * into the first, because a gardener who can read which of the two is wrong can
 * do something about one of them. It withholds the figure for the same reason.
 *
 * @param cropName - The crop's own name.
 * @returns The sentence.
 */
export function noCountForTheDepthLine(cropName: string): string {
  return `This one is not deep enough for ${cropName}, so I cannot say how many more will fit.`;
}

/**
 * What the index says under its rows, so the grouping is not left to be inferred.
 *
 * @param asking - How many spaces want something this week.
 * @param quiet - How many are fine.
 * @returns The sentence, or null where nothing is asking.
 */
export function indexSummary(asking: number, quiet: number): string | null {
  if (asking === 0) return null;
  const spaces = asking === 1 ? 'space wants' : 'spaces want';
  const rest = quiet === 1 ? 'other one is fine' : `other ${countWord(quiet)} are fine`;
  return `${countWordCapitalised(asking)} ${spaces} something this week. The ${rest} and I will move them up when they are not.`;
}

/**
 * What the field over a large index asks for.
 *
 * An extension, marked as one: `garden-scale.html` asks for a search at this
 * count and publishes no words for it. It names the act rather than the field,
 * which is what every other control in this product does.
 *
 * Staged in `docs/design-requests/2026-08-25-nothing-a-gardener-builds-is-capped.md`.
 */
export const FIND_A_SPACE = 'Find a space';

/**
 * What the index says where nothing the gardener has answers to their typing.
 *
 * An extension, staged with the one above, and it is a statement rather than a
 * failure: nothing went wrong, and the garden is exactly as it was. It carries
 * no control, because the field the gardener is standing in is the way out of
 * it and a second offer of that would be two.
 *
 * The typing itself is deliberately not quoted back. It is free text of any
 * length, and a sentence built around it would be a sentence this product
 * cannot hold to a cap or to its own voice.
 */
export const NOTHING_BY_THAT_NAME = 'Nothing here is called that';
export const NOTHING_BY_THAT_NAME_SENTENCE =
  'Every space you have is still here. Clear the field and they are all back.';

/**
 * What the index says under its rows while the field is narrowing them.
 *
 * An extension, staged with the two above. It replaces the published sentence
 * rather than standing beside it: that one counts the whole garden, and a list
 * showing three of forty spaces cannot close with a sentence about the other
 * thirty-seven.
 *
 * @param shown - How many rows are on the screen.
 * @param all - How many spaces the gardener has.
 * @returns The sentence.
 */
export function foundSummary(shown: number, all: number): string {
  return `Showing ${countWord(shown)} of your ${countWord(all)} spaces.`;
}

/**
 * What a row says when its work is already past its own deadline.
 *
 * One word, and it never blames anybody: the job is still open and the row says
 * so, which is the same thing the task card says where its window bar would be.
 */
export const LATE = 'Late';

/**
 * When the next dated thing in a quiet space or container falls.
 *
 * @param day - The date, in words.
 * @returns The line the row carries instead of a deadline.
 */
export function nextOn(day: string): string {
  return `Next ${day}`;
}

/** The heading over the list of what each plant needs to grow in. */
export const WHAT_EACH_NEEDS = 'What each one needs to grow in';

/** The three states of the have-or-need mark, in the gardener's own words. */
export const HAVE_IT = 'Have it';
export const NEED_IT = 'Need it';
export const NOT_SAID = 'Not said';

/** The three blocks behind the disclosure, always all three and always in this order. */
export const MATERIAL = 'Material';
export const FILL = 'Fill';
export const SPACING = 'Spacing';

/**
 * What the disclosure says closed, which is what it opens.
 *
 * **It states rather than asks, and it named a fourth block until the captain's
 * playtest of 5 September 2026.** It read `Why a pot that size?`, and behind it
 * sat the publishers and page numbers the figures were curated from. The
 * captain's instruction was that the why is unnecessary and that all the
 * gardener cares about is facts, so the block went and the question went with
 * it: a control cannot go on asking a question the screen behind it no longer
 * answers. What is left behind the control is what the plant needs, so that is
 * what the control names.
 *
 * The words are the list's own heading read one card down, which is the design
 * system's `What each one needs to grow in` narrowed to the one plant the card
 * is about.
 */
export const SHOW_WHAT_IT_NEEDS = 'What it needs';

/**
 * What the same control says open.
 *
 * One word, because the control is already under the plant it belongs to and
 * every other word would be the card repeating itself. It is the word the
 * design system allows a disclosure in place of its label, said on its own
 * rather than closing a phrase about a reason there no longer is.
 */
export const HIDE_WHAT_IT_NEEDS = 'Hide';

/**
 * What it says open on the task detail's own disclosure.
 *
 * The controls card pairs this with whatever question the surface asked, and
 * one surface still asks one: the task detail's `Why now?`, which is a fact
 * about tonight's weather rather than a reason the product wrote about itself.
 * The container spec card said it too until 5 September 2026 and now states
 * what it opens instead; see `SHOW_WHAT_IT_NEEDS` above. It stays in this file
 * rather than moving to `day/copy.ts` with its one remaining reader, because
 * moving it is a change to a surface this branch does not own.
 */
export const HIDE_THE_REASON = 'Hide the reason';

/**
 * A block with nothing behind it says so rather than being left out.
 *
 * A missing block reads as a card that failed to load, and the honest statement
 * is that the figure is not known. Where the record is unsure, the card is
 * unsure with it: hiding the weakest figure on the screen would make it look
 * like the strongest.
 *
 * **It said which sources had been consulted until 5 September 2026**, which
 * told a gardener about the product's own curation rather than about their
 * plant. What they can act on is that the figure is not there.
 */
export const NOTHING_CURATED = 'Not known for this crop.';

/**
 * The control at the foot of the list, which counts rather than saying continue.
 *
 * The number is the point: it is the count of every mark that is not have it, so
 * the two answers that mean "not sorted" are counted the same way. It never says
 * buy. What happens next is a job in a window, and where a gardener gets a pot is
 * not this product's business.
 *
 * @param outstanding - How many marks are not have it.
 * @returns The label, or null once nothing is outstanding.
 */
export function putOnTheListLabel(outstanding: number): string | null {
  if (outstanding <= 0) return null;
  const things = outstanding === 1 ? 'the one I need' : `the ${countWord(outstanding)} I need`;
  return `Put ${things} on the list`;
}

/** What sits under that control, so marking one off is not a commitment. */
export const MARK_THEM_OFF = 'You can mark them off as you get hold of them.';

/** What the foot of the list says once every mark is have it. */
export const NOTHING_OUTSTANDING = 'Everything these plants need is already here.';

/**
 * The one control that leads to setting a space up.
 *
 * The captain's own words, of 3 September 2026: "If you need the user to set up
 * things then just have simple CTA's that will say let's go to setup instead of
 * showing a huge list of things that they need to do". So the space says there
 * is something to do and the screen behind this says what, which is the same
 * split every other row in that block already keeps.
 *
 * An extension. The design system draws the list and publishes no control that
 * leads to it; see `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
 */
export const LETS_GO_TO_SETUP = "Let's go to setup";

/**
 * What sits under that control, saying setting the bed up is not finished.
 *
 * It carries no number, which is firstmate's decision of 4 September 2026. It
 * carried one until then and no noun could hold it: the figure is of plantings,
 * so `plant` was false about what was being counted, and `group` is this
 * repository's own word for what a tap acts on rather than a gardener's. The way
 * out is the captain's own instruction of 3 September 2026, which asked for a
 * simple call to action rather than a list, and the screen this opens states the
 * whole of it one press later, so a beginner loses nothing by reading the figure
 * there instead of here.
 *
 * An extension, staged in the same request as the control above.
 */
export const STILL_TO_SET_UP = 'Setting this bed up is not finished.';

/**
 * What a crop the gardener has chosen and not yet put in is called.
 *
 * The one phrase this state needs, written once, because three spellings of one
 * fact is how a screen starts contradicting itself. Built from the verb the
 * design system already publishes on the control that plants a crop.
 *
 * It was read by the plant's own label, by the caption a container drew under
 * the scene and by the line on a switcher card until 3 September 2026. The
 * captain's playtest of that day took both of the others away, so the row's own
 * three words are the whole of it and `plantRowLabel` is the one reader left.
 */
const TO_PLANT = 'to plant';

/**
 * What a plant that is chosen and not yet in is called.
 *
 * The state travels on the name rather than on a count, which is what the
 * caption under the drawn container needed and what the row still needs: a
 * count is a claim about a bed nobody has touched yet.
 *
 * @param cropName - The crop's own name.
 * @returns The name the label states.
 */
function tallyPlanned(cropName: string): string {
  return `${cropName} ${TO_PLANT}`;
}

/**
 * What the row calls a plant whose season is over and that gave a harvest.
 *
 * The catalogue's own word for the status: `harvested` is "finished and taken".
 * It says what happened to the plant and nothing about how the gardener did.
 */
const FINISHED = 'finished';

/**
 * What it calls one whose season is over and that never gave one.
 *
 * `data/enums/planting_status.yaml` calls that status "died or never produced"
 * and says the diary must carry why; this is the shorter half of the same fact,
 * on the row where a gardener goes looking for the plant. It states the outcome
 * rather than naming the plant a failure, and `voice-rules.html` bans that word
 * outright.
 */
const NO_HARVEST = 'no harvest';

/**
 * What the plant list calls a crop every way of sowing has run out for.
 *
 * **The design system's own label, not a phrase coined here.**
 * `scenario-plant-list.html` publishes it as the third of its three calendar
 * refusals and draws it alone beside a crop name, which is exactly what a row
 * states. Its own rule about them is that no two may open with the same words,
 * and it refuses "Too late to sow this year" by name for standing one row from
 * "Too late to start this year"; this one names the thing that shut instead, and
 * it is the only one of the three that speaks about the crop rather than about
 * the gardener's place or year.
 *
 * It measures 22 characters against `renderRule.kickerMaxChars`, which is what
 * the card holds all four of its labels to. `copy.test.ts` measures it against
 * the token rather than against that sentence, so moving the cap moves the gate.
 */
export const PAST_ITS_SOWING_WINDOW = 'Past its sowing window';

/**
 * The same label as the clause a row carries, which is lower case.
 *
 * Derived rather than retyped, because two spellings of one published label is
 * how a screen starts disagreeing with the card it came from. It follows a comma
 * on the row, exactly as `finished` and `no harvest` do, and a capital in the
 * middle of `Cantaloupe, Past its sowing window` would read as two labels rather
 * than one sentence.
 */
const PAST_ITS_SOWING_WINDOW_CLAUSE = PAST_ITS_SOWING_WINDOW.toLowerCase();

/**
 * What the row calls a plant whose growth stage has drained and whose status
 * has not named an ending.
 *
 * **The design system's own word, not one coined here.**
 * `garden-plant-glyphs.html` gives this state a column of its own in the glyph
 * library, headed `Spent` and glossed "Finished or lost. Same shape, drained of
 * colour", and then a section headed "Spent, which is not a failure state". So
 * the word names exactly the shape that card draws for this state, which is the
 * whole point: taking the system's own word for it is what stops the product
 * coining a second one.
 *
 * It is the honest word here and `finished` is not, for the reason that card
 * gives. Drained means finished **or** lost, and the two are drawn identically
 * on purpose; where the status says which, the row says which and this state is
 * never reached. Where it does not, claiming a harvest was taken would be the
 * interface inventing the half of the fact a drained stage deliberately
 * withholds.
 *
 * It measures 5 characters against `renderRule.kickerMaxChars`, which is what
 * the card holds all of its labels to, and `copy.test.ts` measures it against
 * the token rather than against that sentence.
 */
export const SPENT = 'Spent';

/**
 * The same label as the clause a row carries, which is lower case.
 *
 * Derived rather than retyped, for the reason `PAST_ITS_SOWING_WINDOW_CLAUSE` is:
 * two spellings of one published label is how a screen starts disagreeing with
 * the card it came from. It follows a comma exactly as the other three endings
 * do.
 */
const SPENT_CLAUSE = SPENT.toLowerCase();

/**
 * What the row says in place of a count, by the state the plant is in.
 *
 * `growing` is the one state that has a number to say at all, so it is the one
 * null here; the number is drawn beside the name rather than written into it,
 * which is `PlantGroup.shownCount` and the captain's ask of 11 September 2026.
 * Exhaustive over `GroupState`, so a state added to `group.ts` has to be given
 * words rather than falling through to a count of plants that are not there.
 */
const INSTEAD_OF_A_COUNT: Readonly<Record<GroupState, string | null>> = {
  planned: null,
  sown: null,
  growing: null,
  finished: FINISHED,
  failed: NO_HARVEST,
  shut: PAST_ITS_SOWING_WINDOW_CLAUSE,
  spent: SPENT_CLAUSE,
};

/**
 * What a plant is, on its own row wherever that list is drawn.
 *
 * That is the opened space, the plant's own screen and the add-a-plant view, all
 * three of which draw `ui/garden/plants-list.tsx`, so one plant reads the same
 * way in all three.
 *
 * Seven forms, and which one is drawn is a fact about the bed rather than a
 * choice. The crop's own name once it is up. A crop and the word sown while it
 * is seed in the ground, because a count of seed is a claim about germination
 * nobody can make. A crop and the fact that it is still to plant while nothing
 * of it is in the ground at all, because a count of plants there would be a
 * claim about a bed nobody has touched.
 *
 * **The count left the label on 11 September 2026** and no claim went with it.
 * The captain asked for the plant names "listed with a badge next to it showing
 * the number of plants", so the one state that had a number to state now states
 * it in the badge `PlantGroup.shownCount` decides, and the other six are
 * untouched: a badge is drawn only where the label already carried a figure, so
 * nothing counts a bed that nobody has touched.
 *
 * The last four are the ending, and they are here because a count is a claim
 * about a bed too. A picked radish and a bush bean the season finished before
 * it cropped both read `Radish 40` and `Bush bean 1` until 2026-08-21, beside a
 * picture drawing bare soil where both of them stood.
 *
 * **The third of them is a claim about the calendar and it was the loudest.**
 * `to plant` is a promise, and a cantaloupe whose last sowing window shut on
 * 5 May was still making it on 31 October. It carries the plant list's own
 * refusal instead, because a gardener meeting that label at onboarding and again
 * on their own bed is reading one fact twice rather than two facts.
 *
 * **The fourth is the one the drawing was already making.** A plant whose growth
 * stage has reached senescence or dormancy read as one that was up until
 * 2026-08-22, beside a drawing of it drained. It carries the glyph card's own
 * word for that state.
 *
 * @param cropName - The crop's own name.
 * @param state - Which of the seven things the row is saying.
 * @returns The row's label.
 */
export function plantRowLabel(cropName: string, state: GroupState): string {
  const ending = INSTEAD_OF_A_COUNT[state];
  if (ending !== null) return `${cropName}, ${ending}`;
  if (state === 'planned') return tallyPlanned(cropName);
  return state === 'sown' ? `${cropName} sown` : cropName;
}

/**
 * What one batch of a crop is called where a bed is carrying several of them.
 *
 * The row's own three forms say what a crop is and how far it has got, which is
 * all a bed with one sowing of each crop needs. A bed carrying nine
 * successions of radish got nine rows all reading `Radish 40`, which is the list
 * refusing to answer the only question it is there to answer.
 *
 * **The day it went in is what a batch is called**, because it is the fact the
 * gardener themselves supplied and the one the succession card already speaks
 * in: the card that put the batch there says "The last one went in 10 days ago",
 * and the diary files it against that same day. A number would name the batch by
 * a position in a list nobody can see, and a word like "second" would be wrong
 * the moment an earlier batch is pulled.
 *
 * The ordinal is the fallback and nothing more. A batch the gardener has chosen
 * and not yet sown has no day to be named by, and two of those in one bed would
 * otherwise read identically.
 *
 * @param label - What the row says about the crop on its own.
 * @param sownOn - The day the batch went in, absent where it has not.
 * @param ordinal - Which batch of its crop in that container this is, from one.
 * @returns The label, with the batch named.
 */
export function batchRowLabel(label: string, sownOn: string | undefined, ordinal: number): string {
  if (sownOn === undefined) return `${label}, batch ${String(ordinal)}`;
  return `${label}, sown ${dayAndShortMonth(sownOn)}`;
}

/**
 * The heading on a space with no plantings on it at all.
 *
 * The first of the four forms `garden-planned-planting.html` states, and the
 * only one that is a heading. It is a statement about plantings and never about
 * what has germinated: drawing it whenever nothing was in the ground told every
 * gardener their bed was empty on the day setting up ended. The other three were
 * the switcher card's own line and went with the drawing on 3 September 2026,
 * because a card in a plain list has the space's name and its facts on it and a
 * sentence counting the same plants twice is the crowding the captain refused.
 */
export const NOTHING_PLANTED = 'Nothing is in it yet';

/**
 * What a space with nothing in it says.
 *
 * The space itself is the empty state: it is already the gardener's, it is
 * already the right shape, and the only thing missing is a plant. So this states
 * the position and never apologises, and there is no illustration of a place
 * above a place.
 *
 * One word of it moved on 3 September 2026 and the shape did not: the card
 * writes `The bed is drawn before anything is in it`, which was a claim about
 * the scene over it, and there is no scene now. Staged in
 * `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
 */
export const NOTHING_PLANTED_SENTENCE =
  'The bed is here before anything is in it. The first thing you plant goes here.';

/**
 * A depth or a volume floor, as the closed line states it.
 *
 * "At least", because a gardener told "a 30 cm pot" will pass over the 40 cm one
 * they already own. A range stays a range and a floor stays a floor.
 *
 * @param depth - The rooting depth the record calls a minimum.
 * @param volume - The volume it calls a minimum, or null where none is published.
 * @param units - The gardener's two unit settings.
 * @returns The part of the closed line that carries the figures.
 */
export function containerFloors(
  depth: Measurement | null,
  volume: Measurement | null,
  units: UnitPreferences,
): string | null {
  const parts: string[] = [];
  if (depth !== null) parts.push(`at least ${formatMeasurement(depth, units)} deep`);
  if (volume !== null) parts.push(`holding ${formatMeasurement(volume, units)}`);
  return parts.length === 0 ? null : parts.join(', ');
}

/**
 * How far apart the plants go, as a range.
 *
 * Two sources that disagree produce a range, and both ends are stated rather
 * than a midpoint no source published.
 *
 * @param from - The bottom of the published range.
 * @param to - The top of it.
 * @param units - The gardener's two unit settings.
 * @returns The sentence.
 */
export function spacingLine(from: Measurement, to: Measurement, units: UnitPreferences): string {
  const low = formatMeasurement(from, units);
  const high = formatMeasurement(to, units);
  return low === high ? `${low} between plants.` : `${low} to ${high} between plants.`;
}

/**
 * Joins a list of things into a sentence.
 *
 * @param items - The things, already in the order they should be read.
 * @returns Them, with commas and a final "or".
 */
export function orList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} or ${String(items.at(-1))}`;
}

/**
 * The same, for a list of things that all apply.
 *
 * @param items - The things.
 * @returns Them, with commas and a final "and".
 */
export function andList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${String(items.at(-1))}`;
}

/** A sentence starts with a capital letter, and the names it is built from do not. */
export function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ---------------------------------------------------------------------------
 * What a space lets a gardener change
 * ------------------------------------------------------------------------ */

/**
 * The three headings a bed's own settings sort its rows under, beside the
 * fourth, which is `RESTING_AND_REMOVING`.
 *
 * The arrangement the You tab settled on 6 September 2026, said about a bed: a
 * heading is the noun the group is about, a row is the name of one fact, and the
 * answer stands beside the name rather than under it.
 * `garden-space-settings.html` heads the first group *What I plan this bed
 * against* and puts a line of explanation under every row in it, so a gardener
 * looking for the sun figure read four reasons on the way to it, three of them
 * about why the row under them could not be pressed. The captain played it on 5
 * September 2026 and asked for fewer words and fewer presses, so the reasons are
 * gone and the names are what is left.
 *
 * **The first of them is one word from 11 September 2026**, and that word is the
 * captain's own: "The 'What I plan this bed against' is hard to read. Keep
 * setting headers simple and concise for example 'Environment'. Do this for all
 * settings headers going forward, even outside of the garden space." The heading
 * was also the screen's own title, so `SETTINGS` is what titles it now and this
 * names the group alone.
 *
 * `Environment` is what the generator reads about the bed, `Contents` is what
 * there is in it to plant in, and `Greenhouse` is what has been fitted under the
 * glass. The fourth keeps the card's own words because it names two acts rather
 * than one subject, and `apps/app/src/you/copy.test.ts` states it as the one
 * exception it is.
 *
 * They are written in sentence case and drawn in capitals, because `labelSmall`
 * carries the transform.
 */
export const ENVIRONMENT = 'Environment';
export const CONTENTS = 'Contents';
export const GREENHOUSE = 'Greenhouse';

/**
 * The four rows under `Environment`, each a noun and never a question.
 *
 * Three of the four are fixed for the life of the bed and no longer say so in
 * words. The chevron is what says it: a mark promising a destination is drawn
 * only where one exists, so a row with no chevron and no press is a row that
 * leads nowhere, which is the rule the whole product already keeps. `Sun` is the
 * fourth and the only one of them that opens anything.
 *
 * `City` states its answer under its name rather than beside it, because a
 * geocoder wrote that label and this repository cannot measure text it did not
 * write; `ui/every-settings-row-fits-one-line.test.ts` holds the whole of that
 * rule. The You tab draws a row of the same name for the same fact and takes
 * the word from here, because the city is a garden's own and a word written
 * twice is two places for one row to be renamed.
 *
 * **The screen that row opens is titled from here too**, which is the same
 * sentence said about a destination rather than about a second row. It carried
 * `PLACE_TITLE` in `you/copy.ts` reading `Your city` until the captain's
 * playtest of 11 September 2026 asked for `City`, and a second constant holding
 * the word this one already holds is the drift this docblock was written
 * against: the row and the screen it opens are one name, so the header names
 * the thing the row named rather than agreeing with it by hand.
 */
export const SUN = 'Sun';
export const CITY = 'City';
export const COVER = 'Cover';
export const FACING = 'Facing';

/**
 * What the facing row states where the gardener said they did not know.
 *
 * `BEARING_NAME` writes `Not sure which way`, which is an answer to a question,
 * and this is the same fact as a value on a row. The four bearings take
 * `BEARING_WORD`, which is the bare word the space's own bar already states.
 */
export const NOT_SURE = 'Not sure';

/**
 * The two rows under `Contents`.
 *
 * **`Containers` states how many and never what kind**, which is a measurement
 * rather than a preference: `Containers` beside `12 plastic containers` is 221dp
 * of a 180dp track at the narrowest width a container is ever drawn at, so the
 * kind cannot stand on the row beside the name and the chevron. The label says
 * what the figure counts, which is what rule 4 of this surface asks of a figure,
 * and the screen one press behind it names every kind. It read `Twelve plastic
 * containers` as the row's own heading until 6 September 2026, with *Add one,
 * take one out, or change its size* under it.
 *
 * **`Setup` states nothing at all**, because what is behind it is a record
 * rather than an answer: it is the way in to what each plant is standing in,
 * drawn at every count, and there is no figure on it for a row to carry.
 */
export const CONTAINERS = 'Containers';
export const SETUP = 'Setup';

/**
 * The thermometer row under `Greenhouse`, beside `VENTS`.
 *
 * One word rather than `A thermometer`, because a row is a name and an article
 * is what a sentence needs.
 */
export const THERMOMETER = 'Thermometer';

/** What each exposure is called on its own read-only row. */
const COVER_WORD = {
  outdoor: 'Under the open sky',
  greenhouse: 'Under glass',
  /**
   * Indoors, which the card does not draw and which the product supports.
   *
   * An extension to this system and marked as one, in the shape the two the card
   * does draw take: it names the roof the bed is under and nothing else. It is
   * raised in `docs/design-requests/2026-08-24-what-a-space-lets-you-change.md`.
   */
  indoor: 'Indoors, on a sill',
} as const;

/**
 * What is over this bed, in the words its own read-only row uses.
 *
 * @param exposure - Where the space is.
 * @returns The row's own heading.
 */
export function coverRowLabel(exposure: Exposure): string {
  return COVER_WORD[exposure];
}

/** The vents row's own heading. */
export const VENTS = 'Vents';

/** What a fitting row states at its right, which is the whole of the choice. */
export const FITTED = 'Fitted';

/** The other answer. */
export const NOT_FITTED = 'Not fitted';

/**
 * The heading over the last group.
 *
 * Two acts that both stop a bed generating work, in the order of how much they
 * take. `Danger zone` is a phrase from another kind of product and this system
 * has no voice for it.
 *
 * A container's own settings read it too, since 25 August 2026, because a group
 * can now rest on its own and the group under that heading holds exactly the
 * same two acts one level down. `garden-containers.html` draws that heading as
 * `Removing`, from the day the row under it was the only one there;
 * `docs/design-requests/2026-08-25-resting-one-thing-in-a-bed.md` stages the
 * change rather than keeping two headings for one pair of acts.
 */
export const RESTING_AND_REMOVING = 'Resting and removing';

/**
 * The one sentence the sun screen adds, which is the reason it exists.
 *
 * It replaces setting up's own closing line on the same screen, which explains
 * why a guess is safe to make rather than why a correction is worth making.
 */
export const THINGS_GROW_AND_FENCES_GO_UP =
  'Things grow and fences go up. Tell me when they do and I will plan around it.';

/* ---------------------------------------------------------------------------
 * A bed at rest
 * ------------------------------------------------------------------------ */

/**
 * The state, on a card, as a group heading and as the name of the row that
 * states it.
 *
 * A gardener rests a bed; the product does not pause one. `Paused` and
 * `Archived` are both words about a record.
 *
 * It is the row's own name on a bed's settings and on a container's from 6
 * September 2026, where it was the row's answer before; `YES` and `NO` under it
 * are the answers now.
 */
export const RESTING = 'Resting';

/**
 * The two answers the resting rows state, on a bed and on a container alike.
 *
 * `Resting` and `Being tended` were the row itself until 6 September 2026, which
 * put the answer where the name belongs: a gardener scanning the group read two
 * states and had to work out what question they were answers to. The name is
 * `RESTING` and these are what stands beside it, which is the shape every other
 * row on every settings screen in this product takes.
 */
export const YES = 'Yes';
export const NO = 'No';

/**
 * The band at the top of a resting bed.
 *
 * The date, so a gardener who does not remember doing it can see when, and then
 * the whole of what it means in one clause.
 *
 * @param since - The day it was rested, as `YYYY-MM-DD`.
 * @returns The band's own sentence.
 */
export function restingSinceLine(since: string): string {
  return `Resting since ${dayAndShortMonth(since)}. Nothing here is on your list.`;
}

/**
 * The same band on a bed the product rested itself, which names who rested it.
 *
 * **A rest the product chose is not the same as a rest the gardener chose, and
 * the gardener has to be able to tell**, which is the captain's own condition of
 * 25 August 2026. The day alone cannot say it: a gardener who has been away a
 * season does not remember what they did or did not press before they left, and
 * the band would read as a claim that they rested the bed themselves.
 *
 * The subject is the agent, so it accounts for itself rather than reporting what
 * the gardener failed to do, which is the same rule `jobsHandedOverLine` keeps.
 * It says why in the same breath as the day, because a gardener who reads only
 * the first clause has been told the wrong thing.
 *
 * An extension. `garden-paused-space.html` publishes one band and it is the one
 * above, from the day the gardener was the only thing that could rest a bed.
 * `docs/design-requests/2026-08-25-resting-one-thing-in-a-bed.md` stages it.
 *
 * @param since - The day the product rested it, as `YYYY-MM-DD`.
 * @returns The band's own sentence.
 */
export function restedWhileAwayLine(since: string): string {
  return `I rested this bed on ${dayAndShortMonth(since)}, while you were away. Nothing here is on your list.`;
}

/**
 * The control that ends it, where the jobs would have been.
 *
 * It names what the product starts doing rather than what the state is called,
 * which is what stops it needing the word `Resting` to be understood.
 */
export const START_PLANNING_AGAIN = 'Start planning for this bed again';

/**
 * The question the screen behind the row asks.
 *
 * Asked about the agent's own behaviour, because that is the only thing resting
 * changes.
 */
export const AM_I_PLANNING_FOR_THIS_BED = 'Am I planning for this bed?';

/** The three things resting does, in the order a gardener worries about them. */
export const REST_IT_AND_I_WILL_STOP =
  'Rest it and I will stop handing you work for it. Everything in it stays where it is, and the week goes to your other beds.';

/** Keeping the bed on the list, which says what it means rather than restating the question. */
export const YES_KEEP_IT_ON_MY_LIST = 'Yes, keep it on my list';

/** The other answer, in the same shape. */
export const NO_LET_IT_REST = 'No, let it rest';

/** What makes resting safe to try, and an honest statement of what starting again does. */
export const YOU_CAN_START_AGAIN =
  'You can start again whenever you like, and I will pick up from wherever the plants have got to.';

/* ---------------------------------------------------------------------------
 * The offer to rest a bed
 * ------------------------------------------------------------------------ */

/**
 * The band on the day, which is the whole of the offer on that surface.
 *
 * It names the bed and asks. It never says the gardener neglected anything,
 * because a bed rested on purpose and a bed that slipped somebody's mind look
 * exactly the same from in here.
 *
 * @param spaceName - What the gardener calls the bed.
 * @returns The band's own sentence.
 */
export function nothingHasHappenedLine(spaceName: string): string {
  return `Nothing has happened in the ${spaceName} for a month. Shall I rest it?`;
}

/**
 * The question the screen behind that band opens with.
 *
 * @param spaceName - What the gardener calls the bed.
 * @returns The question.
 */
export function shallIRestLine(spaceName: string): string {
  return `Shall I rest the ${spaceName}?`;
}

/**
 * What the product has to show for itself, which is the evidence under the
 * question.
 *
 * The agent is the subject, so the sentence reads as the product accounting for
 * its own silence rather than as a tally of what the gardener did not do.
 *
 * @param jobs - How many jobs the bed was handed over the stretch.
 * @param since - The first day of the stretch, as `YYYY-MM-DD`.
 * @returns The sentence.
 */
export function jobsHandedOverLine(jobs: number, since: string): string {
  const noun = jobs === 1 ? 'job' : 'jobs';
  const answered = jobs === 1 ? 'it has' : 'them has';
  return `I have handed you ${countWord(jobs)} ${noun} for it since ${dayAndShortMonth(since)} and none of ${answered} been answered.`;
}

/** Why the product asks rather than deciding, which is the whole of the rule. */
export const ONLY_YOU_KNOW_WHICH =
  'That is what a bed being rested on purpose looks like, and it is what a bed that slipped your mind looks like. Only you know which.';

/** Letting it rest, on the offer screen. */
export const YES_LET_IT_REST = 'Yes, let it rest';

/** The other answer, which says the gardener is still there. */
export const NO_I_AM_STILL_TENDING = 'No, I am still tending it';

/** What the offer promises under its two answers. */
export const RESTING_CHANGES_NOTHING =
  'Resting it changes nothing in the bed. Everything in it stays where it is, and you can start again whenever you like.';

/* ---------------------------------------------------------------------------
 * One thing in a bed at rest
 * ------------------------------------------------------------------------ */

/**
 * Every word a resting container adds, one level under the resting bed.
 *
 * **An extension to the design system, and marked as one.**
 * `garden-paused-space.html` draws a bed at rest and `garden-containers.html`
 * draws the rows a container carries, and neither says anything about one thing
 * in a bed resting on its own. So the sentences below are written locally, in
 * the register the resting bed already publishes, and are staged for hand-back
 * in `docs/design-requests/2026-08-25-resting-one-thing-in-a-bed.md`.
 *
 * Four of the resting bed's own words are reused rather than rewritten:
 * `RESTING` is the row's own name and says nothing about a bed, `YES` and `NO`
 * are the two answers that row can state and say nothing about one either, and
 * `YOU_CAN_START_AGAIN` is the promise under the answers on the screen behind
 * it. Rewriting any of the four would be two spellings of one sentence for two
 * surfaces that mean exactly the same thing by it.
 */

/** The way back off the screen the container's own resting row opens. */
export const BACK_FROM_CONTAINER_RESTING = 'Back';

/**
 * The question the screen behind that row asks.
 *
 * Plural, because a container row speaks for the whole group: a gardener who
 * answered three grow bags has one record with a count on it, and resting it
 * rests all three.
 */
export const AM_I_PLANNING_FOR_THESE = 'Am I planning for these?';

/** What resting them does, in the order a gardener worries about it. */
export const REST_THESE_AND_I_WILL_STOP =
  'Rest them and I will stop handing you work for what is in them. Everything in them stays where it is, and the week goes to the rest of your garden.';

/** Keeping them on the list, which says what it means rather than restating the question. */
export const YES_KEEP_THESE_ON_MY_LIST = 'Yes, keep them on my list';

/** The other answer, in the same shape. */
export const NO_LET_THESE_REST = 'No, let them rest';

/**
 * What one row of the list of what a bed holds says about a group at rest.
 *
 * A clause rather than the bed's own whole sentence, because it stands after the
 * size on a row that is already two facts long. It names the day for the reason
 * the bed's band names one: a gardener who does not remember doing it can see
 * when.
 *
 * @param since - The day they were rested, as `YYYY-MM-DD`.
 * @returns The clause, with no capital and no full stop.
 */
export function containerRestingClause(since: string): string {
  return `resting since ${dayAndShortMonth(since)}`;
}

/* ---------------------------------------------------------------------------
 * Coming back to a bed the product put down
 * ------------------------------------------------------------------------ */

/**
 * Every word the coming-back question uses.
 *
 * **An extension to the design system, and marked as one.** Nothing in the
 * bundle draws it: `garden-paused-space.html` draws a bed at rest and
 * `scenario-offer-to-pause.html` draws the product asking to rest one, and
 * neither says anything about picking one back up. So the sentences below are
 * written locally, in the register those two cards already publish, and are
 * staged for hand-back in
 * `docs/design-requests/2026-08-25-resting-one-thing-in-a-bed.md`.
 *
 * Two rules run through all of them and both are the captain's.
 *
 * The agent is the subject of every sentence that accounts for the rest, because
 * the product rested this bed and saying so plainly is the whole of how a
 * gardener tells its rest from their own. It is the same rule
 * `jobsHandedOverLine` and `restedWhileAwayLine` already keep.
 *
 * And nothing anywhere promises anything about a plant. The product has not seen
 * the bed for a season and has changed nothing in it, so the only honest thing it
 * can say about what is out there is that it does not know.
 */

/**
 * The band on the day, which is the whole of the question on that surface.
 *
 * It names the bed and says who rested it, because a gardener coming back to a
 * bed that stopped being planned for has to be told the product did that before
 * they are asked anything about it.
 *
 * @param spaceName - What the gardener calls the bed.
 * @returns The band's own sentence.
 */
export function restedWhileYouWereAwayLine(spaceName: string): string {
  return `I rested the ${spaceName} while you were away. Shall I pick it back up?`;
}

/**
 * The question the screen behind that band opens with.
 *
 * @param spaceName - What the gardener calls the bed.
 * @returns The question.
 */
export function pickItUpLine(spaceName: string): string {
  return `Shall I pick the ${spaceName} back up?`;
}

/**
 * What the product has to show for itself, which is the evidence under the
 * question.
 *
 * It says what it did and why in one clause each, because a gardener who reads
 * only the first half has been told the product stopped and not told that time
 * passing is the whole of the reason.
 */
export const I_STOPPED_WHILE_YOU_WERE_AWAY =
  'You were away a whole growing season, so I stopped planning for this bed rather than carrying on against weather that had already happened.';

/**
 * Why the product asks rather than deciding, which is the whole of the rule.
 *
 * The same shape as `ONLY_YOU_KNOW_WHICH` and for the same reason: the product
 * is at the end of what it can honestly work out, and the sentence says so
 * instead of guessing.
 */
export const ONLY_YOU_KNOW_WHAT_IS_OUT_THERE =
  'I have not seen this bed since. Only you know what is out there now.';

/** Picking the bed back up, which says what it means rather than restating the question. */
export const YES_PICK_IT_UP = 'Yes, pick it back up';

/** The other answer, which leaves the bed exactly where the product left it. */
export const NO_LEAVE_IT_RESTING = 'No, leave it resting';

/**
 * What the question promises under its two answers.
 *
 * It is the captain's own limit said out loud: nothing may guess a plant forward
 * or end one on the strength of time having passed. A gardener has to be able to
 * answer this without wondering what answering it does to the plants, and the
 * answer is nothing at all.
 */
export const WHATEVER_YOU_SAY_NOTHING_MOVES =
  'Whichever you say, nothing in the bed moves. I have not changed a single plant while you were away, and I will not decide for you what came through.';

/* ---------------------------------------------------------------------------
 * What is in a bed to plant in
 * ------------------------------------------------------------------------ */

/**
 * The outlined control that names the act, which two surfaces draw.
 *
 * At the foot of the list of what a bed holds, which is where
 * `garden-containers.html` draws it, and on the bed's own screen beside
 * `ADD_A_PLANT` from 11 September 2026. The captain playtested it that day and
 * found the act unreachable: "There is no way to add a container to a garden
 * space". It really was reachable, at Garden, then the bed's settings, then the
 * list of what the bed holds, then this control, which is three presses behind
 * a screen nobody looking at a bed would open to plant something. So the bed
 * itself carries it too, one word for one act in both places, because a second
 * wording would read as a second act. `garden-plot.html` draws no such control
 * on the space, so that placement is an extension and is staged in
 * `docs/design-requests/2026-09-11-a-container-you-can-add-a-plant-to.md`.
 *
 * That list is headed and titled `CONTAINERS`, which is the row on the bed's own
 * settings that opens it: the captain's rule of 11 September 2026 that a
 * settings heading is simple and concise, and the city screen's own rule that a
 * screen is titled with the same word as the row that opens it. It read `What is
 * in this bed` until that day, in both places.
 */
export const ADD_A_CONTAINER = 'Add a container';

/**
 * The two headings one container's own screen adds, beside `CONTENTS` and
 * `RESTING_AND_REMOVING`, which it shares with the bed one level up.
 *
 * Shared rather than restated for the reason the last heading was already
 * shared: it is one arrangement drawn twice, so a gardener who has read the
 * bed's own settings has read these.
 */
export const CONTAINER = 'Container';
export const SIZE = 'Size';

/**
 * The three rows under `Container`.
 *
 * `Name` states what the gardener typed under its own name rather than beside
 * it, for the reason `City` does one level up: it is text this repository did
 * not write, so nothing here can measure it against the row.
 */
export const KIND = 'Kind';
export const QUANTITY = 'Quantity';
export const NAME = 'Name';

/** The rows under `Size`, one per answer the container was really asked for. */
export const LENGTH = 'Length';
export const WIDTH = 'Width';
export const DEPTH = 'Depth';

/**
 * The one row under `Size` nobody answered, which is how much the container holds.
 *
 * The captain asked for it on 11 September 2026: "we need settings and
 * information on each container available, such as its dimensions, volume". It
 * is stated rather than asked, and that is the whole of why it is a row with no
 * chevron on it: `bedVolumeLitres` is the length by the width by the depth, so
 * the figure follows from three answers the gardener already gave and there is
 * nothing here for a fourth question to correct. A pot is round and a bag
 * slumps, so neither states a volume at all and neither draws the row.
 *
 * **An extension to the design system, and marked as one.**
 * `garden-containers.html` draws `Kind`, `Quantity`, `Name` and the three
 * dimensions and publishes no volume row, so the wording and the placement are
 * staged in `docs/design-requests/2026-09-11-a-container-you-can-add-a-plant-to.md`.
 */
export const VOLUME = 'Volume';

/** The two rows under `Contents`. */
export const SOIL = 'Soil';
export const PLANTS = 'Plants';

/**
 * What the plants row states where nothing is standing in the container.
 *
 * A word rather than the digit the row states at every other count, because
 * nought is the one figure on a settings row that reads as a fault rather than
 * as an answer.
 */
export const NONE = 'None';

/** What the fill row states where the gardener said the container is full. */
export const READY_TO_PLANT = 'Ready to plant';

/** What it states where they said it needs filling. */
export const NEEDS_FILLING = 'Needs filling';

/**
 * What it states where nobody has been asked.
 *
 * A third answer rather than the second, because absent means nobody said and
 * saying it needs filling would be the product inventing what it was told. Every
 * container described before 24 August 2026 carries it.
 */
export const NOT_SAID_YET = 'Not said yet';

/** The row itself, in the gardener's own word for it. */
export const TAKE_THESE_OUT = 'Take these out';

/** Why the last group in a bed cannot go, and where to go instead. */
export const THE_ONLY_THING_TO_PLANT_IN =
  'This is the only thing in this bed to plant in. Deleting the bed is how it goes.';

/**
 * What goes with a container, counted off its own record.
 *
 * A figure rather than a warning, which is what makes it worth reading: a
 * gardener about to take a bed out can see exactly what leaves with it.
 *
 * @param plants - How many plantings stand in it.
 * @returns The second line of the removing row.
 */
export function plantsGoTooLine(plants: number): string {
  if (plants === 0) return 'Nothing is growing in them';
  const noun = plants === 1 ? 'plant' : 'plants';
  return `The ${countWord(plants)} ${noun} in them go too`;
}

/**
 * What is growing in a container, as the answer the row states.
 *
 * A digit rather than a spelled count and its noun, from 6 September 2026: the
 * row is named `Plants`, so `Two plants` beside it says the noun twice, and the
 * garden index already states a count of containers in digits.
 *
 * `NONE` rather than a nought, because a nought on a settings row reads as a
 * figure that failed to arrive rather than as an answer.
 *
 * @param plants - How many plantings stand in it.
 * @returns What the row states.
 */
export function plantsInThemValue(plants: number): string {
  return plants === 0 ? NONE : String(plants);
}

/** What a container with nothing growing in it says after its size. */
export const NOTHING_IN_THEM_YET = 'nothing in them yet';

/**
 * How deep the soil in a container is, stated to a gardener.
 *
 * @param depth - The figure in the unit its own band question is answered in.
 * @param units - The gardener's two settings.
 * @returns The clause.
 */
function soilDepthClause(depth: Measurement, units: UnitPreferences): string {
  return `${formatMeasurement(depth, units)} of soil`;
}

/**
 * How big one container is, in the figures the product plans with.
 *
 * The length and the width where the gardener was asked for them, and the depth
 * always. A pot and a grow bag are asked for nothing but the depth, so they
 * state the depth alone rather than a made-up footprint.
 *
 * Each figure arrives in the unit its own question was answered in, which is
 * metres for a length and centimetres for a depth, so the sentence reads
 * `1.5 m by 1 m, 45 cm of soil` rather than restating everything in one unit.
 *
 * @param size - The figures, already in their own units.
 * @param units - The gardener's two settings.
 * @returns The clause, which is the second line of a container's own row.
 */
export function containerSizeClause(
  size: {
    readonly depth: Measurement;
    readonly length: Measurement | null;
    readonly width: Measurement | null;
  },
  units: UnitPreferences,
): string {
  const depth = soilDepthClause(size.depth, units);
  if (size.length === null || size.width === null) return depth;
  const long = formatMeasurement(size.length, units);
  const wide = formatMeasurement(size.width, units);
  return `${long} by ${wide}, ${depth}`;
}

/* ---------------------------------------------------------------------------
 * Moving a plant from one container to another
 * ------------------------------------------------------------------------ */

/**
 * Every word on the screen a card that moves a plant opens.
 *
 * **An extension to the design system, and marked as one.** The system draws no
 * card for moving a plant between containers: `garden-containers.html` covers
 * adding a container, taking one out and the rows a container carries, and says
 * nothing about a plant changing which one it stands in. So every sentence below
 * is written locally, out of the register the system does publish, and is staged
 * for hand-back in `docs/design-requests/2026-08-24-moving-a-plant-from-the-card-that-asks.md`.
 *
 * The register is the resting screen's, because this is the same kind of screen:
 * a question at the top, a line under it saying what the answer changes, choice
 * controls with the standing answer marked, and a promise under them. Nothing
 * here is confirmed, because nothing here is destructive.
 */

/** The way back off the screen the card opens. The glyph carries no word of its own. */
export const BACK_FROM_MOVE = 'Back';

/**
 * The question the screen asks.
 *
 * It asks where the plant is rather than where to put it, because the gardener
 * has already done the work by the time they are answering: the card asked them
 * to plant it out or to graft it, and this is the product catching up with what
 * is now true in the garden.
 *
 * @param plantName - The crop, in the gardener's own words and lower case.
 * @returns The question.
 */
export function whereIsItStandingLine(plantName: string): string {
  return `Where is the ${plantName} standing now?`;
}

/** What the answer changes, which is everything the product plans for that plant. */
export const MOVE_IT_AND_EVERYTHING_FOLLOWS =
  'Tell me which one it is in and everything I plan for it follows it there: the watering, the counts, and how full each container is.';

/**
 * Why every container is on the list rather than only the ones that suit.
 *
 * Said only where nothing in the bed suits the crop on the two curated gates,
 * which are the kind of container and how deep it is. The product suggests and
 * never gates, so the answer is to say what it thinks and then get out of the
 * way, in the same voice the crop list's own escape route uses.
 */
export const NOTHING_HERE_LOOKS_RIGHT =
  'None of these looks right to me for it, either in kind or in depth. You can see the bed and I cannot, so pick the one it is really in.';

/** What makes moving safe to try, which is that a move takes nothing away. */
export const YOU_CAN_MOVE_IT_AGAIN =
  'Nothing is lost by moving it, and you can move it again the next time a card asks.';

/* ---------------------------------------------------------------------------
 * A tick this bed has nowhere to put
 * ------------------------------------------------------------------------ */

/**
 * The heading over the ticks this bed cannot hold.
 *
 * The agent's own statement, in the shape every other failure heading in this
 * product takes, and it names the act rather than the reason so the sentence
 * under it is the only place the reason is written. Both numbers are written out
 * rather than one covering the other, because "I have nowhere to put them" over
 * one crop reads as the product having lost count of what was ticked.
 *
 * Every string in this block is an extension to the design system, marked as one
 * here: the system draws the card and publishes no sentence for a bed with
 * nothing in it that suits a crop. See
 * `docs/design-requests/2026-09-11-a-tick-this-bed-cannot-hold.md`.
 *
 * @param count - How many ticks the bed has nowhere to put.
 * @returns The heading.
 */
export function nowhereToPutHeading(count: number): string {
  return count === 1 ? 'I have nowhere to put it' : 'I have nowhere to put them';
}

/**
 * Why, where the rest of the ticks are going in anyway.
 *
 * Said before the press rather than after it, so a tick is never dropped without
 * the screen having named it first. It states what will happen to the crop and
 * then what would change that, which is the two halves every failure sentence in
 * this product is written in.
 *
 * The way out named is adding a container, because that is the one act that
 * makes this bed able to hold the crop and it is a real one: the bed's own
 * settings carry the control that adds one. Unticking is not named here, because
 * the other ticks are going in either way and there is nothing to clear.
 *
 * @param names - The crops, in the gardener's own words and lower case.
 * @returns The sentence.
 */
export function nowhereToPutSomeLine(names: readonly string[]): string {
  const them = names.length === 1 ? 'it' : 'them';
  return `Nothing in this bed will hold ${orList(names.map((name) => `the ${name}`))}, so I will leave ${them} out. Add a container that suits ${them} and you can plant ${them} here.`;
}

/**
 * The same, where the bed can hold none of what was added.
 *
 * A second sentence rather than the one above with a clause added, because the
 * two leave the gardener in two different places: above, the press still plants
 * something and the bed is what has to change; here the press does nothing at
 * all, so what they added is the other thing they can change and it is named.
 *
 * It says nothing about the network, and that is the whole point of it. Until
 * 11 September 2026 this case set the sentence that asks the gardener to try
 * again when they have signal, over a refusal read off the bed in front of them
 * that never sent a request anywhere.
 *
 * @param names - The crops, in the gardener's own words and lower case.
 * @returns The sentence.
 */
export function nowhereToPutAnyLine(names: readonly string[]): string {
  const them = names.length === 1 ? 'it' : 'them';
  return `Nothing in this bed will hold ${orList(names.map((name) => `the ${name}`))}. Add a container that suits ${them}, or add a plant this bed can hold.`;
}
