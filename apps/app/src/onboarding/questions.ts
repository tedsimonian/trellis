import { isBedKind, type ContainerKind, type Exposure } from '@trellis/domain';

import { LENGTH, SUN, WIDTH } from '../garden/copy';

import {
  ABOVE_LABEL,
  ALREADY_FILLED_LABEL,
  ALREADY_GROWING_LABEL,
  ANYTHING_OVER_BODY,
  ANYTHING_OVER_THE_TOP,
  ANYTHING_TALL_BESIDE_IT,
  ANYTHING_TALL_BODY,
  BESIDE_LABEL,
  CONTAINER_CHOICE_LABEL,
  CONTAINERS_TITLE,
  HOW_MANY,
  IF_IT_NEEDS_FILLING,
  IF_SOMETHING_IS_GROWING,
  IS_ANYTHING_GROWING_IN_IT,
  IS_THERE_SOIL_IN_IT_ALREADY,
  NEAR_ENOUGH_IS_FINE,
  NEAR_ENOUGH_ON_A_BRIGHT_DAY,
  SHADED_FROM_OUTSIDE,
  SHADED_FROM_OUTSIDE_BODY,
  SOIL_DEPTH,
  SUN_HOURS_LABEL,
} from './copy';
import {
  ABOVE_ANSWERS,
  ALREADY_FILLED_ANSWERS,
  ALREADY_GROWING_ANSWERS,
  BESIDE_ANSWERS,
  SUN_HOURS_ANSWERS,
  type OnboardingAnswers,
} from './answers';

/**
 * Every question that describes a container, as a table rather than as screens.
 *
 * Two lists come out of it and they are one wording. `questionsFor` is the whole
 * of what can be asked about a bed and what is around it, and the Garden tab
 * reopens every one of those ten from the bed's own settings.
 * `onboardingQuestionsFor` is the narrower one setting up's own container step
 * walks, which is the container and its size and nothing else; see that function
 * for why the four that left the flow left it.
 *
 * `scenario-four-questions.html` drew four and stated the count as a contract:
 * "Four questions, and never a fifth." It has been overruled three times.
 *
 * **The captain overruled it on 24 August 2026** for question six, because
 * whether the container already holds its fill is neither computable nor
 * deferrable, and the engine reads it to decide whether the gardener is told to
 * fill the bed before anything is sown.
 *
 * **The captain overruled it again on 25 August 2026** for question three, how
 * much sun the bed gets. Every space was written a flat six hours and the facing
 * screen printed a promise to correct that as things grew; nothing anywhere
 * could, and the shortlist narrowed every garden in the product against the same
 * six hours.
 *
 * **The captain overruled it in the other direction on 5 September 2026**, after
 * playing the app: "it is way too many questions and too many words and too much
 * information in general". So setting up asks three of these six: question one
 * and question two on its own container step, and question three, the sun, on a
 * step of its own. What is beside the bed, what is over it and what is in it are
 * the Garden tab's.
 *
 * A question and a screen are different things and this file names both: one
 * question takes more than one screen where the container is a bed, and the
 * ordinal is the question's own identity, so the two cards can name it in their
 * own prose and `QUESTION_LABEL` can hold one word for it wherever it is asked.
 *
 * Which screens a branch has depends on two earlier answers, which is why it is
 * a function rather than a constant. A greenhouse drops question five, because
 * the card says a greenhouse is by definition covered. A container that is not a
 * bed drops length and width, because the card says "a container asks only for
 * its depth". A navigator cannot hold a route list that changes shape, so the
 * flow holds one route and an index into this list.
 *
 * Nothing here draws anything, and nothing here writes a sentence. Every title
 * and every label comes out of `copy.ts`.
 */

/** Which answer a screen sets, which is also its key in `OnboardingAnswers`. */
export type QuestionId =
  | 'containerKind'
  | 'count'
  | 'lengthBandId'
  | 'widthBandId'
  | 'depthBandId'
  | 'alreadyFilled'
  | 'alreadyGrowing'
  | 'sunHours'
  | 'beside'
  | 'above';

/** One answer a gardener can press. */
export interface ChoiceOption {
  /** What it sets the answer to. */
  readonly value: string;
  /** What it says. */
  readonly label: string;
}

/** Which band table a size screen draws, which decides its boundaries and its unit. */
export type Dimension = 'length' | 'width' | 'depth';

/**
 * How a screen is answered: from a fixed list, from the band table for a
 * dimension, or by counting.
 *
 * A count is its own kind rather than a list of numbers, because a list of
 * numbers has to stop somewhere and the number of beds a gardener owns does
 * not. `component-inputs.html` draws the counting panel once and says what it
 * is for in as many words: "the product's answer to every count a gardener
 * owns". How many containers there are is one of those counts.
 */
export type Answered =
  | { readonly kind: 'choice'; readonly options: readonly ChoiceOption[] }
  | { readonly kind: 'band'; readonly dimension: Dimension }
  | { readonly kind: 'count' };

/** One screen of step 3. */
export interface Question {
  readonly id: QuestionId;
  /** Which of the six it belongs to, counting from one. */
  readonly question: number;
  readonly title: string;
  /** The line under the title, or null where the card draws none. */
  readonly body: string | null;
  readonly answered: Answered;
}

/**
 * Which containers each place can hold.
 *
 * The outdoor four are the card's own list, in its order. A greenhouse takes
 * the same four, because a greenhouse has a border in the ground as often as it
 * has staging with pots on it, and nothing about being under glass rules any of
 * them out. Indoors takes the three that fit on a sill or a table and none of
 * the three that do not: open ground and a raised bed are not indoor things,
 * and a grow bag needs a floor that can take the water.
 */
const CONTAINERS_BY_EXPOSURE: Readonly<Record<Exposure, readonly ContainerKind[]>> = {
  outdoor: ['ground', 'raised_bed', 'pot', 'grow_bag'],
  greenhouse: ['ground', 'raised_bed', 'pot', 'grow_bag'],
  indoor: ['windowsill_tray', 'pot', 'plastic_container'],
};

/**
 * The containers that have a length and a width worth asking about.
 *
 * The card's rule, in its own words: "A container asks only for its depth,
 * because its volume follows from the kind and the depth." A bed is the case
 * where the gardener can see two sides of a rectangle and the product cannot
 * work them out from anything.
 */
/**
 * Whether this container is a bed, so its length and width are asked.
 *
 * `isBedKind` in `@trellis/domain` is the one definition, because the same
 * answer decides whether a volume is written for the container and whether that
 * volume can be divided back into the growing area the plant count is derived
 * from. Two definitions would let this flow write a figure the reader refused to
 * read.
 */
export const isBed = isBedKind;

/**
 * Whether the question about what is above it is asked at all.
 *
 * "Question four is not asked at all, because a greenhouse is by definition
 * covered." That was the card's own ordinal for it, and the sun question now
 * stands where it did, so what is above the bed is question five and is still
 * the one question a place under cover is never asked. The same sentence is
 * true of indoors for the same reason, so the rule is written once against
 * being under cover rather than twice against two values.
 */
function isUnderCover(exposure: Exposure): boolean {
  return exposure !== 'outdoor';
}

/**
 * The fewest of a thing a gardener can describe, which is one.
 *
 * A container nobody has is not described at all, so this is the floor the
 * counting panel's own decrement is shut at, exactly as the counted field on
 * the `Add more` form is shut at one more.
 */
const FEWEST_CONTAINERS = 1;

/**
 * What the count stands at before anybody has touched it.
 *
 * The floor. A stepper states the count it is on, so it has to open on a real
 * number, and one is both the commonest answer and the smallest thing that can
 * be described. Pressing on without touching it therefore records one, which is
 * exactly what the answer `One` recorded before the panel replaced the list.
 */
export const COUNT_OPENS_AT = FEWEST_CONTAINERS;

/** The two answers to whether it already holds its fill, in the card's order. */
const ALREADY_FILLED_OPTIONS: readonly ChoiceOption[] = ALREADY_FILLED_ANSWERS.map((value) => ({
  value,
  label: ALREADY_FILLED_LABEL[value],
}));

/**
 * Question six: whether there is anything in the container to plant into.
 *
 * The captain settled it on 24 August 2026 and it supersedes the card's own
 * four-question contract. It is asked of every place and every container,
 * because a pot on a sill needs compost exactly as a raised bed needs soil, and
 * `fillVolume` in the engine reads the answer whatever the container is.
 */
const FILLED_QUESTION: Question = {
  id: 'alreadyFilled',
  question: 6,
  title: IS_THERE_SOIL_IN_IT_ALREADY,
  body: IF_IT_NEEDS_FILLING,
  answered: { kind: 'choice', options: ALREADY_FILLED_OPTIONS },
};

/** The two answers to whether anything is in it already, in the card's order. */
const ALREADY_GROWING_OPTIONS: readonly ChoiceOption[] = ALREADY_GROWING_ANSWERS.map((value) => ({
  value,
  label: ALREADY_GROWING_LABEL[value],
}));

/**
 * Question six's second screen: whether anything is growing in it already.
 *
 * `garden-containers.html` draws question six as two screens and only the first
 * of them was built until now, which
 * `docs/design-requests/2026-08-24-what-a-space-lets-you-change.md` named as the
 * one thing the cards ask for and the app does not. A gardener describing a bed
 * that already had plants in it was handed seed to buy and seed to sow for what
 * was already in the ground.
 *
 * **It carries question six's own ordinal rather than a seventh.** The two
 * screens are one question about what is in the container, which is what
 * `QUESTION_LABEL` already calls it, so the counter holds still across them
 * exactly as it does across question one's two screens and question two's three.
 * A seventh question would move the count the flow that adds a container
 * prints, which is the one surface left that prints one at all.
 *
 * **Saying yes opens a list rather than moving the flow on**, which is the one
 * thing about this screen that no other question here does. The flow does not
 * branch for it: the answer is recorded like any other, and the surface that
 * drew it opens the plant list over the top. See `garden/already-growing.ts`.
 */
const GROWING_QUESTION: Question = {
  id: 'alreadyGrowing',
  question: 6,
  title: IS_ANYTHING_GROWING_IN_IT,
  body: IF_SOMETHING_IS_GROWING,
  answered: { kind: 'choice', options: ALREADY_GROWING_OPTIONS },
};

/** The five answers to how much sun it gets, in the band table's own order. */
const SUN_OPTIONS: readonly ChoiceOption[] = SUN_HOURS_ANSWERS.map((value) => ({
  value,
  label: SUN_HOURS_LABEL[value],
}));

/**
 * Question three: how much sun the bed gets.
 *
 * The captain settled it on 25 August 2026. Until then the product assumed six
 * hours on every route, printed a promise to correct that as things grew, and
 * had nothing anywhere that could: the figure was written onto every space and
 * read back by nobody. The vague answer went on carrying it until 12 September
 * 2026, when it stopped carrying a figure at all; see `sunHoursFrom`.
 *
 * It is asked of every place and every container, for the reason question six
 * is: a windowsill gets a share of the day exactly as a bed does, and
 * `struggleFor` reads the answer whatever the container is.
 *
 * **It leads the three questions about the light**, which are this, what is
 * beside the bed and what is over it. The gardener's own observation is the
 * headline and the other two describe the surroundings the figure sits in, so
 * the observation is asked first and `garden/sun.ts` reopens the three in this
 * same order behind a row that says how much sun the bed gets. Asking the
 * fences first would land that row on a question about fences.
 *
 * The two are not two readings of one fact and neither replaces the other. The
 * hours are `garden_spaces.sun_hours_estimate`, which is what the shortlist
 * narrows on; the pair are `garden_spaces.shade_level`, which
 * `data/enums/shade_level.yaml` defines as "how much the space is shaded by
 * things the sun-hours estimate does not already capture". That definition was
 * aspirational while the hours were a constant and is true now that they are an
 * answer. A bed nobody has watched carries no hours, so the pair is the whole of
 * what is known about its light.
 */
export const SUN_QUESTION: Question = {
  id: 'sunHours',
  question: 3,
  title: SUN,
  body: NEAR_ENOUGH_ON_A_BRIGHT_DAY,
  answered: { kind: 'choice', options: SUN_OPTIONS },
};

/** The four answers to what is beside it, in the card's order. */
const BESIDE_OPTIONS: readonly ChoiceOption[] = BESIDE_ANSWERS.map((value) => ({
  value,
  label: BESIDE_LABEL[value],
}));

/** The four answers to what is over it, in the card's order. */
const ABOVE_OPTIONS: readonly ChoiceOption[] = ABOVE_ANSWERS.map((value) => ({
  value,
  label: ABOVE_LABEL[value],
}));

/** Question one's first screen: what the plants will be growing in. */
function containerQuestion(exposure: Exposure): Question {
  return {
    id: 'containerKind',
    question: 1,
    title: CONTAINERS_TITLE,
    body: null,
    answered: {
      kind: 'choice',
      options: CONTAINERS_BY_EXPOSURE[exposure].map((value) => ({
        value,
        label: CONTAINER_CHOICE_LABEL[value],
      })),
    },
  };
}

/** Question two, which is one screen for a container and three for a bed. */
function sizeQuestions(kind: ContainerKind): readonly Question[] {
  const depth: Question = {
    id: 'depthBandId',
    question: 2,
    title: SOIL_DEPTH,
    body: NEAR_ENOUGH_IS_FINE,
    answered: { kind: 'band', dimension: 'depth' },
  };
  if (!isBed(kind)) return [depth];
  return [
    {
      id: 'lengthBandId',
      question: 2,
      title: LENGTH,
      body: NEAR_ENOUGH_IS_FINE,
      answered: { kind: 'band', dimension: 'length' },
    },
    {
      id: 'widthBandId',
      question: 2,
      title: WIDTH,
      body: NEAR_ENOUGH_IS_FINE,
      answered: { kind: 'band', dimension: 'width' },
    },
    depth,
  ];
}

/** Question four, which asks the same fact in two ways depending on the place. */
function besideQuestion(exposure: Exposure): Question {
  const underCover = isUnderCover(exposure);
  return {
    id: 'beside',
    question: 4,
    title: underCover ? SHADED_FROM_OUTSIDE : ANYTHING_TALL_BESIDE_IT,
    body: underCover ? SHADED_FROM_OUTSIDE_BODY : ANYTHING_TALL_BODY,
    answered: { kind: 'choice', options: BESIDE_OPTIONS },
  };
}

/**
 * Every screen step 3 will show, in order.
 *
 * The list grows as the gardener answers, because question two cannot be built
 * until question one has said what the container is. Until then it is the two
 * screens that do not depend on anything, which is what the flow needs to draw
 * the first of them.
 *
 * @param exposure - Where the gardener said they would grow.
 * @param containerKind - What they said they would plant in, or null before they have.
 * @returns The screens, in the order they are asked.
 */
export function questionsFor(
  exposure: Exposure,
  containerKind: ContainerKind | null,
): readonly Question[] {
  const opening: readonly Question[] = [
    containerQuestion(exposure),
    {
      id: 'count',
      question: 1,
      title: HOW_MANY,
      body: null,
      answered: { kind: 'count' },
    },
  ];
  if (containerKind === null) return opening;
  const closing: readonly Question[] = isUnderCover(exposure)
    ? [besideQuestion(exposure)]
    : [
        besideQuestion(exposure),
        {
          id: 'above',
          question: 5,
          title: ANYTHING_OVER_THE_TOP,
          body: ANYTHING_OVER_BODY,
          answered: { kind: 'choice', options: ABOVE_OPTIONS },
        },
      ];
  return [
    ...opening,
    ...sizeQuestions(containerKind),
    SUN_QUESTION,
    ...closing,
    FILLED_QUESTION,
    GROWING_QUESTION,
  ];
}

/**
 * The screens setting up's own container step shows, which is the container and
 * its size.
 *
 * Setting up asks five things and this is the third of them, in the captain's
 * own words of 5 September 2026: "what the containers you have". So it is the
 * opening pair and the size of one container, and nothing else. The sun is
 * setting up's as well and is a step of its own outside this narrowing. The four
 * that really left the flow are each asked somewhere the gardener chose to go:
 * what is beside the bed, what is over it, whether it already holds its fill and
 * what is already growing in it are all reached from the bed's own settings.
 *
 * It is a narrowing of `questionsFor` rather than a second table, so the two
 * cannot come to word one question differently. `questionsFor` still builds all
 * ten, because the Garden tab reopens every one of them, and it is not untouched:
 * the playtest shortened six of those ten titles and dropped the containers body
 * to null. The Garden tab's reopen screens carry that same shorter wording by
 * design, because a reopen screen is the question itself rather than a second
 * copy of it, and a second title table is exactly what one table exists to
 * prevent.
 *
 * @param exposure - Where the gardener said they would grow.
 * @param containerKind - What they said they would plant in, or null before they have.
 * @returns The screens, in the order they are asked.
 */
export function onboardingQuestionsFor(
  exposure: Exposure,
  containerKind: ContainerKind | null,
): readonly SettingUpQuestion[] {
  return questionsFor(exposure, containerKind).filter(askedWhileSettingUp);
}

/** The answers setting up collects on its container step, and no others. */
const ASKED_WHILE_SETTING_UP = [
  'containerKind',
  'count',
  'lengthBandId',
  'widthBandId',
  'depthBandId',
] as const satisfies readonly QuestionId[];

/** One of the five, which is the whole of what setting up can ask here. */
export type SettingUpQuestionId = (typeof ASKED_WHILE_SETTING_UP)[number];

/**
 * A question narrowed to the ones setting up asks.
 *
 * The narrowing is what lets a screen read the standing answer straight off
 * `OnboardingAnswers`: every one of these five is a field on that record, and
 * the five that left the flow are not.
 */
export type SettingUpQuestion = Question & { readonly id: SettingUpQuestionId };

/**
 * Whether a question is one of the five, as a guard so the filter narrows.
 *
 * @param question - Any question about a container.
 * @returns True where setting up asks it.
 */
function askedWhileSettingUp(question: Question): question is SettingUpQuestion {
  return (ASKED_WHILE_SETTING_UP as readonly QuestionId[]).includes(question.id);
}

/**
 * The question a flow standing at this cursor is asking, or null where the
 * answers cannot say yet.
 *
 * The one lookup, so the screen that draws a question and the frame that
 * decides what goes under it cannot come to disagree about which question is on
 * the display. Null before the gardener has said where they will grow, because
 * which screens step 3 has depends on that answer.
 *
 * @param answers - Everything the gardener has said so far.
 * @param index - Which of step 3's screens the flow stands on, counting from nought.
 * @returns The question, or null.
 */
export function questionAt(answers: OnboardingAnswers, index: number): SettingUpQuestion | null {
  if (answers.exposure === null) return null;
  return onboardingQuestionsFor(answers.exposure, answers.containerKind)[index] ?? null;
}

/**
 * The count a press lands on, once the plan's own ceiling has had its say.
 *
 * Only the count is ever bounded, because it is the only answer here that is a
 * quantity: every other one describes the place rather than how much of it
 * there is, and a plan has nothing to say about which way a bed faces. It is
 * applied where the answer is drawn rather than inside `questionsFor`, so the
 * number of questions the gardener was promised does not move when a ceiling
 * does.
 *
 * **A ceiling narrows a count and never stops one being expressed.** The
 * question used to offer four answers, of which the top one was open ended, and
 * `Four or more` was stored as the four it opened at: a gardener with seven
 * pots described four, and any ceiling at all took the open answer away and
 * left three as the largest number this question could say. The counting panel
 * has no such end, so what a plan holds is now a bound on the panel rather than
 * the shape of the question, and no plan sets one today.
 *
 * The floor wins over a ceiling of nought, because a flow that could describe
 * no container at all is refused before it is opened rather than here; see
 * `heldFromAddingASpace` in `entitlement/caps.ts`.
 *
 * @param count - The count the press would land on.
 * @param containersLeft - How many more containers the plan holds, or null
 *        where it sets no ceiling.
 * @returns The count to record.
 */
export function countWithin(count: number, containersLeft: number | null): number {
  const capped = containersLeft === null ? count : Math.min(count, containersLeft);
  return Math.max(capped, FEWEST_CONTAINERS);
}

/**
 * Whether the plan holds nothing above the count the panel already states.
 *
 * What the increment reads, so a ceiling shuts that one target rather than
 * taking an answer off a list, and what the note over the panel is drawn from,
 * so the reason is stated at the moment the target goes quiet rather than
 * standing over a question no ceiling has touched.
 *
 * @param count - The count the panel is on.
 * @param containersLeft - How many more containers the plan holds, or null.
 * @returns True where one more is more than the plan holds.
 */
export function countIsCapped(count: number, containersLeft: number | null): boolean {
  return containersLeft !== null && count >= containersLeft;
}

/**
 * Which of the questions really being asked this one is, counting from one.
 *
 * The ordinal on a question is its identity, so the two cards can name it in
 * their own prose and `QUESTION_LABEL` can hold one word for it wherever it is
 * asked. What a counter prints is a rank rather than that ordinal, because a
 * branch asks some of the six and not all of them: the flow that adds a
 * container asks questions one, two and six, so printing the ordinal there would
 * read "6 of 3". The Garden tab's own table has the same gap one question wider,
 * because a place under cover is never asked what is above it and its five
 * questions carry the ordinals one, two, three, four and six.
 *
 * A question spans more than one screen and the counter holds still across them,
 * which is why the rank is taken over the distinct ordinals rather than over the
 * screens.
 *
 * @param questions - Every screen this branch will show, in order.
 * @param question - The ordinal of the question being drawn.
 * @returns Its place among the questions this branch asks.
 */
export function askedNumber(questions: readonly Question[], question: number): number {
  const asked: number[] = [];
  for (const one of questions) if (!asked.includes(one.question)) asked.push(one.question);
  return asked.indexOf(question) + 1;
}
