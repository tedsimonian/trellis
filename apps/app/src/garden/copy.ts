import {
  formatMeasurement,
  type ContainerKind,
  type Exposure,
  type Measurement,
  type UnitPreferences,
} from '@trellis/domain';

import { dayAndShortMonth } from '../day/calendar';
import { countWord, countWordCapitalised } from '../day/copy';
import { bearingFromDegrees } from '../onboarding/answers';
import {
  BEARING_WORD,
  containerPhrase,
  CONTAINER_PLURAL,
  CONTAINER_SINGULAR,
  hoursPhrase,
} from '../onboarding/copy';
import type { GroupState } from './group';
import type { PlantTally } from './planting';
import type { PlotScene } from './plot';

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
 * It says outright that trying again will not help, because the screen it is
 * drawn on carries no control at all and a gardener reading a bare statement has
 * to be told why there is nothing to press rather than left to work it out.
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
 * The line under it: narrower than the other two, because more is known.
 *
 * The garden is read and every row of it is in hand; the one thing missing is the
 * sky, and the sky is what the plan over the garden is built from. So this is the
 * one of the four that says what is already true rather than only what is safe.
 */
export const YOUR_GARDEN_IS_HERE_AND_THE_PLAN_IS_NOT =
  'I have your garden. I could not reach the forecast, so there is no plan over it yet. I will try again when you are back in range.';

/** The one control on that surface, where there is one at all. */
export const TRY_YOUR_GARDEN_AGAIN = 'Try again';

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

/** The heading over a drawing that has become a shortlist of what is asking. */
export const ASKING_TODAY = 'Asking today';

/**
 * What opens the flow that adds a space, on both surfaces that offer it.
 *
 * The last card in the row under the plot, and the outlined control at the foot
 * of the garden index. One string, because it is one job: the two are told
 * apart by where they are drawn rather than by how they read, which is the same
 * reading `ADD_A_PLANT` below is written against.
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
 */
export const ADD_A_PLANT = 'Add a plant';

/**
 * The heading over the rows at the foot of a space the gardener wrote.
 *
 * `garden-plot.html` puts the purpose row "under a label of its own, because
 * everything above it is what the space is doing and this is the only line on
 * the screen the gardener wrote rather than the agent worked out".
 *
 * It states what is in the space at its right from 20 August 2026: the app bar
 * dropped that fact to stop wrapping and this block is where it went. It is here
 * rather than adrift on the screen because the rows under it are what the
 * gardener calls each thing in the space, so the fact and the things it is about
 * are read together. See `spaceMeta` for the decision and `SpaceView.containers`
 * for the words.
 */
export const THIS_SPACE = 'This space';

/**
 * What the city row of that block is, under the city itself.
 *
 * `garden-space-settings.html` writes it word for word, and it is the half of
 * the captain's decision of 24 August 2026 a bed carries: the whole season of
 * this bed is planned against the weather where it was created, whatever the
 * gardener changes the city to afterwards. The row states it and leads nowhere,
 * because "a bed somewhere else is a new bed".
 */
export const WHERE_THIS_BED_IS =
  'Where this bed is. The whole season is planned against the weather here.';

/** What that row is, under the answer standing on it. */
export const WHAT_THIS_BED_IS_FOR = 'What this bed is for';

/** What a screen reader says of the row, which states no destination of its own. */
export const CHANGE_WHAT_THIS_BED_IS_FOR = 'Change what this bed is for';

/**
 * What one row of the naming block is, under the name standing on it.
 *
 * The row's caption is the question its heading answers, which is the shape
 * `WHAT_THIS_BED_IS_FOR` already has on the third row of the same block. The
 * design system's naming card writes both of these and builds them out of the
 * inputs card's own question, "so the two screens ask one question in one
 * voice".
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
 * The same shape the purpose row's hint above has, which is the verb and then
 * the answer being changed.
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
 * `ui/onboarding.tsx` was written for at step 1c and step 7 of setting up, with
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

/** The heading where the bed is here and nobody has said what it is for. */
export const NO_PURPOSE_HEADING = 'I do not know what this bed is for';

/** The line under it, in the same shape as the two above. */
export const NO_PURPOSE_SENTENCE =
  'Nobody has told me yet, so there is no answer on this screen to change. Everything in the bed itself is as you left it.';

/**
 * What a screen reader says of a group chip, which states no destination itself.
 *
 * **An extension to the design system, marked as one.** It is the same shape as
 * the purpose row's hint above, which is the only other chevron-less control in
 * this tab that opens something: the verb, then the answer being changed. The
 * system writes no hint for a chip because no card draws a chip that is a
 * control on a garden. See `docs/design-requests/2026-08-13-counted-groups.md`.
 */
export const CHANGE_HOW_MANY_THERE_ARE = 'Change how many there are';

/**
 * What pressing the scrim over the group count does.
 *
 * **An extension to the design system, marked as one.** The system states the
 * scrim and states that this sheet carries no close control, and it publishes no
 * name for the scrim, so a screen reader announced the only way off the sheet as
 * an unnamed button. This wording is the act rather than the shape: the sheet
 * has no confirm either, because each press of the counted field is already the
 * change, so leaving it keeps what it says rather than discarding anything. See
 * `docs/design-requests/2026-08-22-naming-the-scrim.md`.
 */
export const CLOSE_AND_KEEP_THE_COUNT = 'Close and keep the count';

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

/** The way back off the screen that row opens. The glyph carries no word of its own. */
export const BACK_FROM_PURPOSE = 'Back';

/** The same, off the screen a naming row opens. */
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
 * already takes: `8 spaces · 45 plantings` on `garden-scale.html`, and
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
 * bearing the gardener picked at onboarding step 4. A space whose gardener said
 * they were not sure has no bearing stored and so has no word here, which is
 * the honest answer: the line states what it was told and never a guess.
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
 * What is in it is the fact that goes, because it is the one the drawing under
 * this bar already answers, and because it is the only one of the four with
 * somewhere else to be said in words: `SpaceView.containers` states it over the
 * block that names every container. The other three are nowhere else at all.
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
 * @param sunHours - The estimate the gardener gave.
 * @returns The line under the space's name.
 */
export function spaceMeta(exposure: string, aspect: string | null, sunHours: number): string {
  const parts = [exposure, aspect, `${String(sunHours)} ${SUN_UNIT}`];
  return parts.filter((part) => part !== null).join(CAPTION_JOINER);
}

/**
 * The line under the drawing that says which container this is, and what is in it.
 *
 * The name is unconditional. `containers.label` is what the gardener called the
 * thing rather than something the product generated, so hiding it hides
 * something they wrote, and a bed is called Bed one whether it holds two plants
 * or twenty. The count is the half that waits for the counting threshold,
 * because a count beside four visible plants is the picture arguing with itself.
 * Captain's decision, 2026-08-12.
 *
 * @param label - The container's own name, or null where this is not the first
 *        of the several containers one record stands for.
 * @param tally - What is in it, once there are too many plants to count by eye,
 *        or null below that.
 * @returns The caption, or null where the container has nothing to say.
 */
export function containerCaption(label: string | null, tally: string | null): string | null {
  if (label === null) return tally;
  return tally === null ? label : `${label}${CAPTION_JOINER}${tally}`;
}

/**
 * What the picture says when it could not fit everything at a readable size.
 *
 * The design system's own rule for a scene at the plant-size floor: it stops
 * shrinking, draws as many containers as fit, and says how many it left out
 * underneath, in real type. Without the sentence the picture would be reporting
 * a garden it is not showing, which is worse than being one line longer.
 *
 * It counts and never apologises, and it says *more* because the containers it
 * names are the ones beyond those already drawn above it.
 *
 * @param count - How many containers the picture could not fit.
 * @returns The line, or null where the picture holds everything it meant to.
 */
export function notInThePicture(count: number): string | null {
  if (count <= 0) return null;
  const containers = count === 1 ? 'container is' : 'containers are';
  return `${countWordCapitalised(count)} more ${containers} not in the picture.`;
}

/** One line under a drawing, with the thing it speaks for. */
export interface SceneCaption {
  readonly key: string;
  readonly line: string;
}

/** What the line about a crowded picture is keyed on, which is the picture itself. */
const CROWDED_CAPTION_KEY = 'not-in-the-picture';

/**
 * Everything a drawing cannot carry, in the order it is read.
 *
 * One line per container the picture drew, in the order the picture draws them,
 * and then the one line about what it could not draw at all. That order is the
 * picture's own: a gardener reads down the captions against the scene above
 * them, and a sentence about what is missing belongs after the things that are
 * there rather than in front of them.
 *
 * @param scene - The geometry, already worked out.
 * @returns The lines, each with a stable key.
 */
export function sceneCaptions(scene: PlotScene): readonly SceneCaption[] {
  const drawn = scene.containers.flatMap((container) => {
    const line = containerCaption(container.label, container.tally);
    return line === null ? [] : [{ key: container.key, line }];
  });
  const crowded = notInThePicture(scene.notDrawn);
  return crowded === null ? drawn : [...drawn, { key: CROWDED_CAPTION_KEY, line: crowded }];
}

/**
 * What a space holds and how much of it is asking for something.
 *
 * Only drawn where the scene has stopped drawing all of them, which is the one
 * place the gardener needs to be told that what they are looking at is a
 * shortlist rather than the whole garden.
 *
 * @param containers - What the space holds, already named by kind.
 * @param asking - How many of them want something.
 * @returns The line under the space's name.
 */
export function shortlistMeta(containers: string, asking: number): string {
  return `${sentenceCase(containers)} · ${String(asking)} asking`;
}

/**
 * How many of a space's containers the drawing is showing, of how many it has.
 *
 * The one count on this surface, and it counts the picture rather than the
 * gardener: it says the drawing is a shortlist. Nothing here counts something
 * anybody could be blamed for.
 *
 * @param asking - How many containers are drawn.
 * @param containers - How many the space has.
 * @returns The figure at the end of the heading row.
 */
export function askingOfAll(asking: number, containers: number): string {
  return `${String(asking)} of ${String(containers)}`;
}

/**
 * The heading on the panel that holds the containers with nothing to do in them.
 *
 * @param count - How many are in it.
 * @returns The heading.
 */
export function quietContainersHeading(count: number): string {
  const containers = count === 1 ? 'container is' : 'containers are';
  return `${countWord(count)} ${containers} fine`;
}

/**
 * The heading on the panel a shortlisted space folds its chips into.
 *
 * An extension, marked as one: `garden-scale.html` draws no chip row at all on
 * this rung and so publishes no words for one folded. The heading names what
 * opening it gives rather than counting anything, because the sentence under it
 * is the space's own summary and already carries every count there is.
 *
 * Staged in `docs/design-requests/2026-08-25-nothing-a-gardener-builds-is-capped.md`.
 */
export const WHAT_IS_GROWING_HERE = 'What is growing here';

/**
 * The heading on the panel holding the containers the picture could not fit.
 *
 * An extension, marked as one, and staged with the one above. The picture's own
 * caption already counts them, so this names them instead of counting them
 * again.
 */
export const THE_ONES_NOT_IN_THE_PICTURE = 'The ones not in the picture';

/**
 * What that panel says under its heading.
 *
 * It says whose limit it was. A gardener who reads that three containers are
 * not in the picture has been told something about their bed unless the screen
 * says otherwise, and it is the frame that ran out of room rather than the
 * garden that ran out of sense.
 */
export const THE_BOX_RAN_OUT_OF_ROOM =
  'The picture ran out of room for them, not the bed. Every one of them is here.';

/** What the panel says under that heading, when nothing in it has a date. */
export const NOTHING_TO_DO_IN_ANY = 'Nothing to do in any of them.';

/**
 * The same, where one of them does have a date.
 *
 * @param day - The soonest date, in words.
 * @returns The sentence.
 */
export function soonestLine(day: string): string {
  return `Nothing to do in any of them. The soonest is on ${day}.`;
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

/** The four blocks behind the disclosure, always all four and always in this order. */
export const MATERIAL = 'Material';
export const FILL = 'Fill';
export const SPACING = 'Spacing';
export const WHY = 'Why';

/**
 * What the disclosure says closed, where the container has a name.
 *
 * A disclosure label is a question or the word hide, and the system draws the
 * question naming the thing: "Why a pot that size?", "Why a tray that size?".
 * The name carries its own article, so the sentence is built around it rather
 * than in front of it.
 *
 * @param containerName - The kind of container this plant is in, in the
 *        gardener's words.
 * @returns The question.
 */
export function showTheReasonLabel(containerName: string): string {
  return `Why ${containerName} that size?`;
}

/**
 * The same question where the container has no size to ask about.
 *
 * Open ground is the one kind that is not a container, so the question stays
 * general rather than reading as a sentence about a thing nobody owns.
 */
export const SHOW_THE_REASON = 'Why that size?';

/**
 * What it says open. The one word the system allows a disclosure instead of a
 * question.
 *
 * The one sentence in this file the Garden tab does not own alone. The controls
 * card pairs it with whatever question the surface asked, so the task detail's
 * weather disclosure says it too, and a second copy of the words in
 * `day/copy.ts` is how the two surfaces drift apart. A disclosure holding a
 * method says its own sentence instead, from the task engine's templates.
 */
export const HIDE_THE_REASON = 'Hide the reason';

/**
 * A block with nothing behind it says so rather than being left out.
 *
 * A missing block reads as a card that failed to load, and the honest statement
 * is that nobody has curated the figure yet. Where the record is unsure, the
 * card is unsure with it: hiding the weakest figure on the screen would make it
 * look like the strongest.
 */
export const NOTHING_CURATED =
  'No source consulted for this crop publishes it, so it is not stated.';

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
 * What a crop the gardener has chosen and not yet put in is called.
 *
 * The one phrase this state needs, written once and read by the chip, by the
 * container caption and by the carousel card, because three spellings of one
 * fact is how a screen starts contradicting itself. Built from the verb the
 * design system already publishes on the control that plants a crop.
 */
const TO_PLANT = 'to plant';

/**
 * What a container's caption calls a crop that is chosen and not yet in.
 *
 * The caption is a count and a name, so the state has to travel on the name, and
 * they are the same three words the chip uses: a gardener reading "40 radish to
 * plant" under the picture and "Radish to plant" beside it is reading one fact
 * twice rather than two facts.
 *
 * @param cropName - The crop's own name.
 * @returns The name the caption counts.
 */
export function tallyPlanned(cropName: string): string {
  return `${cropName} ${TO_PLANT}`;
}

/**
 * What the chip calls a plant whose season is over and that gave a harvest.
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
 * refusals and draws it alone beside a crop name, which is exactly the shape a
 * chip is. Its own rule about them is that no two may open with the same words,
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
 * The same label as the clause a chip carries, which is lower case.
 *
 * Derived rather than retyped, because two spellings of one published label is
 * how a screen starts disagreeing with the card it came from. It follows a comma
 * on the chip, exactly as `finished` and `no harvest` do, and a capital in the
 * middle of `Cantaloupe, Past its sowing window` would read as two labels rather
 * than one sentence.
 */
const PAST_ITS_SOWING_WINDOW_CLAUSE = PAST_ITS_SOWING_WINDOW.toLowerCase();

/**
 * What the chip calls a plant the drawing has drained and the status has not
 * named an ending for.
 *
 * **The design system's own word, not one coined here.**
 * `garden-plant-glyphs.html` gives this state a column of its own in the glyph
 * library, headed `Spent` and glossed "Finished or lost. Same shape, drained of
 * colour", and then a section headed "Spent, which is not a failure state". So
 * the word names exactly the shape the picture beside the chip is drawing, which
 * is the whole point: a gardener reading a drained plant and the word under it
 * is reading one fact twice rather than two facts.
 *
 * It is the honest word here and `finished` is not, for the reason that card
 * gives. Drained means finished **or** lost, and the two are drawn identically
 * on purpose; where the status says which, the chip says which and this state is
 * never reached. Where it does not, claiming a harvest was taken would be the
 * interface inventing the half of the fact the drawing deliberately withholds.
 *
 * It measures 5 characters against `renderRule.kickerMaxChars`, which is what
 * the card holds all of its labels to, and `copy.test.ts` measures it against
 * the token rather than against that sentence.
 */
export const SPENT = 'Spent';

/**
 * The same label as the clause a chip carries, which is lower case.
 *
 * Derived rather than retyped, for the reason `PAST_ITS_SOWING_WINDOW_CLAUSE` is:
 * two spellings of one published label is how a screen starts disagreeing with
 * the card it came from. It follows a comma exactly as the other three endings
 * do.
 */
const SPENT_CLAUSE = SPENT.toLowerCase();

/**
 * What the chip says in place of a count, by the state the plant is in.
 *
 * `growing` is the one state that says the number itself, so it is the one null
 * here. Exhaustive over `GroupState`, so a state added to `group.ts` has to be
 * given words rather than falling through to a count of plants that are not
 * there.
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
 * What a plant is, in the chip under the picture.
 *
 * Seven forms, and which one is drawn is a fact about the bed rather than a
 * choice. A crop and a count once it is up. A crop and the word sown while it is
 * seed in the ground, because a count of seed is a claim about germination
 * nobody can make. A crop and the fact that it is still to plant while nothing
 * of it is in the ground at all, because a count of plants there would be a
 * claim about a bed nobody has touched.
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
 * **The fourth is the one the picture was already making.** A plant whose growth
 * stage has reached senescence or dormancy is drawn drained, and the chip beside
 * it counted it as one that was up until 2026-08-22. It carries the glyph card's
 * own word for the shape being drawn.
 *
 * @param cropName - The crop's own name.
 * @param count - How many plants of it there are.
 * @param state - Which of the seven things the chip is saying.
 * @returns The chip's label.
 */
export function plantChip(cropName: string, count: number, state: GroupState): string {
  const ending = INSTEAD_OF_A_COUNT[state];
  if (ending !== null) return `${cropName}, ${ending}`;
  if (state === 'planned') return tallyPlanned(cropName);
  return state === 'sown' ? `${cropName} sown` : `${cropName} ${String(count)}`;
}

/**
 * What one batch of a crop is called where a bed is carrying several of them.
 *
 * The chip's own three forms say what a crop is and how far it has got, which
 * is all a bed with one sowing of each crop needs. A bed carrying nine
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
 * @param chip - What the chip says about the crop on its own.
 * @param sownOn - The day the batch went in, absent where it has not.
 * @param ordinal - Which batch of its crop in that container this is, from one.
 * @returns The chip, with the batch named.
 */
export function batchChip(chip: string, sownOn: string | undefined, ordinal: number): string {
  if (sownOn === undefined) return `${chip}, batch ${String(ordinal)}`;
  return `${chip}, sown ${dayAndShortMonth(sownOn)}`;
}

/**
 * What a whole space holds, on the card that stands for it in the switcher.
 *
 * The switcher's card is the only reader. The opened space drew this same
 * sentence between its chips and its card until 2026-08-14, and the captain's
 * decision of that date dropped it there: no card in the bundle draws it, and
 * the chips above it already state the same two counts. A card in the switcher
 * carries no chips, so the counts are new there and the line stays. See
 * `data/decisions/2026-08-14-space-summary-line.md`.
 *
 * It is a sentence, so it opens with a capital: every count comes from
 * `countWord` and all of those are lower case, which had this card reading "four
 * plants in two containers." until 2026-08-20.
 *
 * A space with nothing in the ground states only what is waiting, because "no
 * plants in one container" was what the card said about a garden the gardener
 * had just chosen three crops for.
 *
 * The three forms below are the second, third and fourth of the four
 * `garden-planned-planting.html` states, and that card names this the one
 * surface that states them: the opened space carries chips, which say the same
 * two counts, and a sentence over them would be the screen saying one thing
 * twice.
 *
 * @param tally - What is in the ground and what is still to go in.
 * @param containers - How many containers they are in.
 * @returns The sentence.
 */
export function spaceSummary(tally: PlantTally, containers: number): string {
  if (tally.planted === 0) return `${plantsWord(tally.planned, true)} ${TO_PLANT}.`;
  const held = `${plantsWord(tally.planted, true)} in ${containersWord(containers)}`;
  if (tally.planned === 0) return `${held}.`;
  return `${held}, and ${countWord(tally.planned)} more ${TO_PLANT}.`;
}

/**
 * A count of plants, with the noun agreeing with it.
 *
 * @param plants - How many.
 * @param opening - True where the count opens a sentence and takes the capital.
 * @returns The words.
 */
function plantsWord(plants: number, opening = false): string {
  const count = opening ? countWordCapitalised(plants) : countWord(plants);
  return `${count} ${plants === 1 ? 'plant' : 'plants'}`;
}

/** A count of containers, with the noun agreeing with it. */
function containersWord(containers: number): string {
  return `${countWord(containers)} ${containers === 1 ? 'container' : 'containers'}`;
}

/**
 * The heading on a space with no plantings on it at all.
 *
 * The first of the four forms `garden-planned-planting.html` states, and the
 * only one that is a heading. It is a statement about plantings and never about
 * what has germinated: drawing it whenever nothing was in the ground told every
 * gardener their bed was empty on the day setting up ended. See `spaceSummary`
 * for the other three.
 */
export const NOTHING_PLANTED = 'Nothing is in it yet';

/**
 * What a space with nothing in it says.
 *
 * The space itself is the empty state: it is already the gardener's, it is
 * already the right shape, and the only thing missing is a plant. So this states
 * the position and never apologises, and there is no illustration of a place
 * above a place.
 */
export const NOTHING_PLANTED_SENTENCE =
  'The bed is drawn before anything is in it. The first thing you plant goes here.';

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
 * The heading over the first group, and the second line on the row that opens
 * the screen.
 *
 * `garden-space-settings.html` writes it twice for one reason: the four facts
 * under it are exactly what the generator reads about a space, so it is the
 * group's own test in the shape the You tab's four groups use, and it is what
 * the row at the foot of the space is promising.
 */
export const WHAT_I_PLAN_THIS_BED_AGAINST = 'What I plan this bed against';

/**
 * Under the sun row, which is the one fact in that group a gardener changes.
 *
 * It read `How much sun I think it gets` until 25 August 2026, which was true
 * while the figure was assumed and nobody was ever asked for it. Setting up asks
 * now, so the row states the gardener's own answer back and the caption says
 * what pressing it reopens.
 */
export const HOW_MUCH_SUN_I_THINK = 'How much sun you told me it gets';

/**
 * How the sun row states the figure, spelled out.
 *
 * The meta line under the app bar writes `6 h sun` and this writes `6 hours of
 * sun`, and the two are the card's own: the bar shares its width with a back
 * control and a row does not. Hours are not a unit setting, because the word is
 * the same in both systems, so nothing here goes through `formatMeasurement`.
 *
 * The count and the noun that agrees with it are `hoursPhrase` in
 * `onboarding/copy.ts`, which the read-back at setting up already writes the
 * same figure through, so the two surfaces cannot come to count hours two
 * different ways.
 *
 * @param hours - The figure the gardener's own answer was turned into.
 * @returns The row's own heading.
 */
export function sunRowLabel(hours: number): string {
  return `${hoursPhrase(hours)} of sun`;
}

/** Why whether it is under cover cannot change. */
export const FROST_REACHES_THEM_APART =
  'Frost reaches a bed and a greenhouse in different ways, so I plan them apart.';

/** Why which way it faces cannot change. */
export const WHICH_WAY_IT_FACES =
  'Which way it faces. It tells me when the light arrives, and how much of it there is is the row above.';

/**
 * The line under the three fixed rows.
 *
 * The captain's ruling said to a gardener rather than to a maintainer. It states
 * the position and points at the answer without offering a control, because
 * there is one way in to adding a space and this screen is not it.
 */
export const THOSE_LAST_THREE_STAY =
  'Those last three stay as they are for as long as this bed does. A bed somewhere else is a new bed.';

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

/** The heading over the group that says what there is to plant in. */
export const WHAT_IS_IN_IT = 'What is in it';

/**
 * What a bed holds, as that row's own heading.
 *
 * `garden-space-settings.html` draws `Two raised beds` and `Four grow bags`,
 * which is the phrase setting up's own read-back already writes and the phrase
 * the space took its name from: the count spelled out, and the kind named in
 * full. So this is `containerPhrase` over the same two plural tables rather than
 * a second wording of the same fact.
 *
 * It is deliberately **not** `containersNamed` from the domain, which writes
 * `2 beds` and `3 grow bags`. That is `garden-scale.html`'s form and it is
 * written for the garden index, where a row shares its track with a thumbnail, a
 * status pill and a date; this row has the width to itself and the card spells
 * the count out. Two cards, two drawings, and each row takes the one drawn for
 * it.
 *
 * @param kind - The kind every container is, or null where they are not all one.
 * @param count - How many individual containers there are.
 * @returns The row's own heading.
 */
export function containersHere(kind: ContainerKind | null, count: number): string {
  const one = count === 1;
  if (kind === null) return containerPhrase(count, one ? 'container' : 'containers');
  return containerPhrase(count, one ? CONTAINER_SINGULAR[kind] : CONTAINER_PLURAL[kind]);
}

/** Under it: the three acts, named. */
export const ADD_ONE_TAKE_ONE_OUT = 'Add one, take one out, or change its size';

/**
 * The heading over the greenhouse group.
 *
 * The gardener's own word for a thing put into a greenhouse after it was built,
 * which is what the captain named. `Equipment` and `Instrumentation` are words
 * about a product rather than about a greenhouse.
 */
export const WHAT_YOU_HAVE_FITTED = 'What you have fitted in here';

/** The thermometer row's own heading. */
export const A_THERMOMETER = 'A thermometer';

/** Under it: what the answer buys the gardener. */
export const SO_I_CAN_READ_IT = 'So I can read what it is really like in here';

/** The vents row's own heading. */
export const VENTS = 'Vents';

/** Under it, in the same shape. */
export const SO_I_KNOW_IT_CAN_VENT = 'So I know it can let the heat out on a hot day';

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

/** Under the resting row, which is what the answer decides. */
export const WHETHER_I_PLAN_ANYTHING = 'Whether I plan anything for this bed';

/**
 * The one sentence the sun screen adds, which is the reason it exists.
 *
 * It replaces setting up's own closing line on the same screen, which explains
 * why a guess is safe to make rather than why a correction is worth making.
 */
export const THINGS_GROW_AND_FENCES_GO_UP =
  'Things grow and fences go up. Tell me when they do and I will plan around it.';

/** What a screen reader hears about where the settings row leads. */
export const CHANGE_WHAT_I_PLAN_AGAINST = 'Opens what I plan this bed against';

/* ---------------------------------------------------------------------------
 * A bed at rest
 * ------------------------------------------------------------------------ */

/**
 * The state, on a row, on a card and as a group heading.
 *
 * A gardener rests a bed; the product does not pause one. `Paused` and
 * `Archived` are both words about a record.
 */
export const RESTING = 'Resting';

/** The other answer, which is what the settings row says while the bed is tended. */
export const BEING_TENDED = 'Being tended';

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
 * Three of the resting bed's own words are reused rather than rewritten:
 * `RESTING` and `BEING_TENDED` are the state on a row and say nothing about a
 * bed, and `YOU_CAN_START_AGAIN` is the promise under the answers and says
 * nothing about one either. Rewriting any of the three would be two spellings of
 * one sentence for two surfaces that mean exactly the same thing by it.
 */

/** The way back off the screen the container's own resting row opens. */
export const BACK_FROM_CONTAINER_RESTING = 'Back';

/** Under the container's resting row, which is what the answer decides. */
export const WHETHER_I_PLAN_ANYTHING_FOR_THESE = 'Whether I plan anything for these';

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

/** The heading over the list of what a bed holds. */
export const WHAT_IS_IN_THIS_BED = 'What is in this bed';

/** The outlined control at the foot of it, which names the act. */
export const ADD_A_CONTAINER = 'Add a container';

/** The heading over what a container is. */
export const WHAT_IT_IS = 'What it is';

/** Why the kind cannot change, said the way the bed says the same thing. */
export const ANOTHER_KIND_IS_ANOTHER =
  'What kind it is. A container of another kind is another container.';

/** Under the count row. */
export const HOW_MANY_THERE_ARE = 'How many there are';

/** Under the label row. */
export const WHAT_YOU_CALL_THEM = 'What you call them';

/** The heading over the three size rows. */
export const HOW_BIG_EACH_ONE_IS = 'How big each one is';

/** Under the length row. */
export const HOW_LONG_EACH_ONE_IS = 'How long each one is';

/** Under the width row. */
export const HOW_WIDE_EACH_ONE_IS = 'How wide each one is';

/** Under the depth row. */
export const HOW_DEEP_THE_SOIL_IS = 'How deep the soil is';

/** The heading over what the container holds. */
export const WHAT_IS_IN_THEM = 'What is in them';

/** Under the fill row. */
export const WHETHER_THERE_IS_SOIL = 'Whether there is soil in them already';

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

/** Why what is growing in a container is stated here and changed on the bed. */
export const YOU_ADD_PLANTS_ON_THE_BED =
  'What is growing in them. You add and take out plants on the bed itself.';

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
 * What is growing in a container, as the row that states it.
 *
 * @param plants - How many plantings stand in it.
 * @returns The row's own heading.
 */
export function plantsInThemLabel(plants: number): string {
  if (plants === 0) return 'Nothing yet';
  const noun = plants === 1 ? 'plant' : 'plants';
  return `${countWordCapitalised(plants)} ${noun}`;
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
