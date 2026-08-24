import { formatMeasurement, type Measurement, type UnitPreferences } from '@trellis/domain';

import { dayAndShortMonth } from '../day/calendar';
import { countWord, countWordCapitalised } from '../day/copy';
import { bearingFromDegrees } from '../onboarding/answers';
import { BEARING_WORD } from '../onboarding/copy';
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

/** The one control on that surface. */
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
