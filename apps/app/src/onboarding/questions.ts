import { isBedKind, type ContainerKind, type Exposure } from '@trellis/domain';

import {
  ABOVE_LABEL,
  ANYTHING_OVER_BODY,
  ANYTHING_OVER_THE_TOP,
  ANYTHING_TALL_BESIDE_IT,
  ANYTHING_TALL_BODY,
  BESIDE_LABEL,
  CONTAINER_CHOICE_LABEL,
  COUNT_LABEL,
  HOW_DEEP_IS_THE_SOIL,
  HOW_LONG_IS_EACH,
  HOW_MANY_OF_THEM,
  HOW_WIDE_IS_EACH,
  NEAR_ENOUGH_IS_FINE,
  PICK_THE_ONE_THAT_FITS,
  SHADED_FROM_OUTSIDE,
  SHADED_FROM_OUTSIDE_BODY,
  WHAT_WILL_YOU_PLANT_IN,
} from './copy';
import { ABOVE_ANSWERS, BESIDE_ANSWERS } from './answers';

/**
 * Step 3, as a table rather than as sixteen screens.
 *
 * `scenario-four-questions.html` draws four questions and states the count as a
 * contract: "Four questions, and never a fifth. Anything a fifth question would
 * gather is either computable, or belongs to a later step, or is not needed to
 * plan a first season." Two of the four take more than one screen, and the
 * kicker holds still across them, so a question and a screen are different
 * things and this file names both.
 *
 * Which screens step 3 has depends on two earlier answers, which is why it is a
 * function rather than a constant. A greenhouse drops question four, because
 * the card says a greenhouse is by definition covered. A container that is not
 * a bed drops length and width, because the card says "a container asks only
 * for its depth". A navigator cannot hold a route list that changes shape, so
 * the flow holds one route and an index into this list.
 *
 * **The total is what will actually be asked.** A greenhouse reads "1 of 3",
 * not "1 of 4". The card numbers the questions by identity so its own prose can
 * name them, and a count that promised four and stopped at three would break
 * the same promise the seven-step bar exists to keep.
 *
 * Nothing here draws anything, and nothing here writes a sentence. Every title
 * and every label comes out of `copy.ts`.
 */

/** Which answer a screen sets, which is also its key in `OnboardingAnswers`. */
export type QuestionId =
  'containerKind' | 'count' | 'lengthBandId' | 'widthBandId' | 'depthBandId' | 'beside' | 'above';

/** One answer a gardener can press. */
export interface ChoiceOption {
  /** What it sets the answer to. */
  readonly value: string;
  /** What it says. */
  readonly label: string;
}

/** Which band table a size screen draws, which decides its boundaries and its unit. */
export type Dimension = 'length' | 'width' | 'depth';

/** How a screen is answered: from a fixed list, or from the band table for a dimension. */
export type Answered =
  | { readonly kind: 'choice'; readonly options: readonly ChoiceOption[] }
  | { readonly kind: 'band'; readonly dimension: Dimension };

/** One screen of step 3. */
export interface Question {
  readonly id: QuestionId;
  /** Which of the four it belongs to, counting from one. */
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
 * Whether question four is asked at all.
 *
 * "Question four is not asked at all, because a greenhouse is by definition
 * covered." The same sentence is true of indoors for the same reason, so the
 * rule is written once against being under cover rather than twice against two
 * values.
 */
function isUnderCover(exposure: Exposure): boolean {
  return exposure !== 'outdoor';
}

/** The count answers, as options over the numbers they set. */
const COUNT_OPTIONS: readonly ChoiceOption[] = COUNT_LABEL.map((label, index) => ({
  value: String(index + 1),
  label,
}));

/**
 * How many of the count answers name an exact number.
 *
 * The last one does not: `Four or more` is open ended, and it is stored as the
 * number it opens at. That matters to the ceiling below, because an open ended
 * answer claims more than any finite ceiling can hold, so it is the first one
 * to go the moment a plan sets one.
 */
const EXACT_COUNT_ANSWERS = COUNT_LABEL.length - 1;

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
    title: WHAT_WILL_YOU_PLANT_IN,
    body: PICK_THE_ONE_THAT_FITS,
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
    title: HOW_DEEP_IS_THE_SOIL,
    body: NEAR_ENOUGH_IS_FINE,
    answered: { kind: 'band', dimension: 'depth' },
  };
  if (!isBed(kind)) return [depth];
  return [
    {
      id: 'lengthBandId',
      question: 2,
      title: HOW_LONG_IS_EACH,
      body: NEAR_ENOUGH_IS_FINE,
      answered: { kind: 'band', dimension: 'length' },
    },
    {
      id: 'widthBandId',
      question: 2,
      title: HOW_WIDE_IS_EACH,
      body: NEAR_ENOUGH_IS_FINE,
      answered: { kind: 'band', dimension: 'width' },
    },
    depth,
  ];
}

/** Question three, which asks the same fact in two ways depending on the place. */
function besideQuestion(exposure: Exposure): Question {
  const underCover = isUnderCover(exposure);
  return {
    id: 'beside',
    question: 3,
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
      title: HOW_MANY_OF_THEM,
      body: null,
      answered: { kind: 'choice', options: COUNT_OPTIONS },
    },
  ];
  if (containerKind === null) return opening;
  const closing: readonly Question[] = isUnderCover(exposure)
    ? [besideQuestion(exposure)]
    : [
        besideQuestion(exposure),
        {
          id: 'above',
          question: 4,
          title: ANYTHING_OVER_THE_TOP,
          body: ANYTHING_OVER_BODY,
          answered: { kind: 'choice', options: ABOVE_OPTIONS },
        },
      ];
  return [...opening, ...sizeQuestions(containerKind), ...closing];
}

/**
 * The answers one question offers, once the plan's own ceiling has had its say.
 *
 * Only the count question is ever narrowed, because it is the only one that
 * asks for a quantity: every other answer here describes the place rather than
 * how much of it there is, and a plan has nothing to say about which way a bed
 * faces. It is applied where the answers are drawn rather than inside
 * `questionsFor`, so the number of questions the gardener was promised does not
 * move when a ceiling does.
 *
 * An answer is offered when the plan holds what it claims. `Four or more`
 * claims an unbounded number, so it stands only where the plan sets no ceiling
 * at all. That leaves three as the largest exact answer this question can give,
 * which is exactly what the free tier holds today; a ceiling above three would
 * need the question itself to offer more answers, and that is the design
 * system's to write rather than this file's to invent.
 *
 * @param question - The question being drawn.
 * @param options - The answers it would offer with no ceiling on it.
 * @param containersLeft - How many more containers the plan holds, or null
 *        where it sets no ceiling.
 * @returns The answers to draw.
 */
export function offeredWithin(
  question: Question,
  options: readonly ChoiceOption[],
  containersLeft: number | null,
): readonly ChoiceOption[] {
  if (question.id !== 'count' || containersLeft === null) return options;
  const highest = Math.min(containersLeft, EXACT_COUNT_ANSWERS);
  return options.filter((option) => Number(option.value) <= highest);
}

/**
 * How many questions this branch asks, which is what the kicker counts to.
 *
 * @param exposure - Where the gardener said they would grow.
 * @returns Four outdoors, three under cover.
 */
export function totalQuestions(exposure: Exposure): number {
  return isUnderCover(exposure) ? 3 : 4;
}
