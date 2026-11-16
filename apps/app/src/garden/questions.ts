import {
  CONTAINER_TYPES_BY_KIND,
  isPlot,
  type ContainerKind,
  type Exposure,
} from '@trellis/domain';

import {
  ACROSS_THE_TOP,
  ALREADY_FILLED_LABEL,
  ALREADY_GROWING_LABEL,
  CONTAINER_CHOICE_LABEL,
  CONTAINER_TYPE_LABEL,
  COVERED_LABEL,
  DO_YOU_HAVE_A_GROW_LIGHT,
  GROW_LIGHT_LABEL,
  HOURS_OF_SUN_ON_A_SUNNY_DAY,
  HOURS_OF_SUN_ON_THE_GLASS,
  HOW_MUCH_SUN,
  HOW_BIG_IS_IT,
  HOW_MANY_CONTAINERS,
  IF_IT_IS_COVERED,
  IF_IT_NEEDS_FILLING,
  IF_SOMETHING_IS_GROWING,
  IS_ANYTHING_GROWING_IN_IT,
  IS_IT_COVERED,
  IS_THERE_SOIL_IN_IT_ALREADY,
  NEAR_ENOUGH_IS_FINE,
  HOW_DEEP_IS_THE_SOIL,
  HOW_LONG_IS_IT,
  HOW_WIDE_IS_IT,
  SUN_HOURS_LABEL,
  WHAT_A_GROW_LIGHT_IS,
  WHAT_IS_IT_MOST_LIKE,
  WHAT_IT_GROWS_IN,
  WHAT_IT_SITS_IN,
} from './setup/onboarding-copy';
import {
  ALREADY_FILLED_ANSWERS,
  ALREADY_GROWING_ANSWERS,
  COVERED_ANSWERS,
  GROW_LIGHT_ANSWERS,
  SUN_HOURS_ANSWERS,
} from '../model/onboarding-answers';

export type QuestionId =
  | 'containerKind'
  | 'containerType'
  | 'count'
  | 'lengthBandId'
  | 'widthBandId'
  | 'planterSize'
  | 'depthBandId'
  | 'size'
  | 'alreadyFilled'
  | 'alreadyGrowing'
  | 'sunHours'
  | 'growLight'
  | 'covered';

export interface ChoiceOption {
  readonly value: string;
  readonly label: string;
}

export type Dimension = 'length' | 'width' | 'depth';

export type Answered =
  | { readonly kind: 'choice'; readonly options: readonly ChoiceOption[] }
  | { readonly kind: 'band'; readonly dimension: Dimension }
  | { readonly kind: 'planter' }
  | { readonly kind: 'size'; readonly rows: readonly Question[] }
  | { readonly kind: 'count' };

export interface Question {
  readonly id: QuestionId;
  readonly question: number;
  readonly title: string;
  readonly body: string | null;
  readonly answered: Answered;
}

// Ground indoors is not a thing a gardener has, so indoors offers the one kind it can.
export const KINDS_BY_EXPOSURE: Readonly<
  Record<Exposure, readonly [ContainerKind, ...ContainerKind[]]>
> = {
  outdoor: ['container', 'plot'],
  greenhouse: ['container', 'plot'],
  indoor: ['container'],
};

const FEWEST_CONTAINERS = 1;

export const COUNT_OPENS_AT = FEWEST_CONTAINERS;

const ALREADY_FILLED_OPTIONS: readonly ChoiceOption[] = ALREADY_FILLED_ANSWERS.map((value) => ({
  value,
  label: ALREADY_FILLED_LABEL[value],
}));

const FILLED_QUESTION: Question = {
  id: 'alreadyFilled',
  question: 4,
  title: IS_THERE_SOIL_IN_IT_ALREADY,
  body: IF_IT_NEEDS_FILLING,
  answered: { kind: 'choice', options: ALREADY_FILLED_OPTIONS },
};

const ALREADY_GROWING_OPTIONS: readonly ChoiceOption[] = ALREADY_GROWING_ANSWERS.map((value) => ({
  value,
  label: ALREADY_GROWING_LABEL[value],
}));

const GROWING_QUESTION: Question = {
  id: 'alreadyGrowing',
  question: 4,
  title: IS_ANYTHING_GROWING_IN_IT,
  body: IF_SOMETHING_IS_GROWING,
  answered: { kind: 'choice', options: ALREADY_GROWING_OPTIONS },
};

const SUN_OPTIONS: readonly ChoiceOption[] = SUN_HOURS_ANSWERS.map((value) => ({
  value,
  label: SUN_HOURS_LABEL[value],
}));

export const SUN_QUESTION: Question = {
  id: 'sunHours',
  question: 3,
  title: HOW_MUCH_SUN,
  body: HOURS_OF_SUN_ON_A_SUNNY_DAY,
  answered: { kind: 'choice', options: SUN_OPTIONS },
};

const GREENHOUSE_SUN_QUESTION: Question = { ...SUN_QUESTION, body: HOURS_OF_SUN_ON_THE_GLASS };

export function sunQuestionFor(exposure: Exposure | null): Question {
  return exposure === 'greenhouse' ? GREENHOUSE_SUN_QUESTION : SUN_QUESTION;
}

export const GROW_LIGHT_QUESTION: Question = {
  id: 'growLight',
  question: 3,
  title: DO_YOU_HAVE_A_GROW_LIGHT,
  body: WHAT_A_GROW_LIGHT_IS,
  answered: {
    kind: 'choice',
    options: GROW_LIGHT_ANSWERS.map((value) => ({ value, label: GROW_LIGHT_LABEL[value] })),
  },
};

export const COVERED_QUESTION: Question = {
  id: 'covered',
  question: 3,
  title: IS_IT_COVERED,
  body: IF_IT_IS_COVERED,
  answered: {
    kind: 'choice',
    options: COVERED_ANSWERS.map((value) => ({ value, label: COVERED_LABEL[value] })),
  },
};

function containerQuestion(exposure: Exposure): Question {
  return {
    id: 'containerKind',
    question: 1,
    title: WHAT_IT_GROWS_IN,
    body: WHAT_IT_SITS_IN,
    answered: {
      kind: 'choice',
      options: KINDS_BY_EXPOSURE[exposure].map((value) => ({
        value,
        label: CONTAINER_CHOICE_LABEL[value],
      })),
    },
  };
}

export function typeQuestion(kind: ContainerKind): Question {
  return {
    id: 'containerType',
    question: 1,
    title: WHAT_IS_IT_MOST_LIKE,
    body: null,
    answered: {
      kind: 'choice',
      options: CONTAINER_TYPES_BY_KIND[kind].map((value) => ({
        value,
        label: CONTAINER_TYPE_LABEL[value],
      })),
    },
  };
}

const COUNT_QUESTION: Question = {
  id: 'count',
  question: 1,
  title: HOW_MANY_CONTAINERS,
  body: null,
  answered: { kind: 'count' },
};

function sizeQuestions(kind: ContainerKind): readonly Question[] {
  const depth: Question = {
    id: 'depthBandId',
    question: 2,
    title: HOW_DEEP_IS_THE_SOIL,
    body: NEAR_ENOUGH_IS_FINE,
    answered: { kind: 'band', dimension: 'depth' },
  };
  if (!isPlot(kind)) {
    return [
      {
        id: 'planterSize',
        question: 2,
        title: HOW_BIG_IS_IT,
        body: ACROSS_THE_TOP,
        answered: { kind: 'planter' },
      },
      depth,
    ];
  }
  return [
    {
      id: 'lengthBandId',
      question: 2,
      title: HOW_LONG_IS_IT,
      body: NEAR_ENOUGH_IS_FINE,
      answered: { kind: 'band', dimension: 'length' },
    },
    {
      id: 'widthBandId',
      question: 2,
      title: HOW_WIDE_IS_IT,
      body: NEAR_ENOUGH_IS_FINE,
      answered: { kind: 'band', dimension: 'width' },
    },
    depth,
  ];
}

export function questionsFor(
  exposure: Exposure,
  containerKind: ContainerKind | null,
): readonly Question[] {
  if (containerKind === null) return [containerQuestion(exposure), COUNT_QUESTION];
  return [
    containerQuestion(exposure),
    COUNT_QUESTION,
    ...sizeQuestions(containerKind),
    sunQuestionFor(exposure),
    FILLED_QUESTION,
    GROWING_QUESTION,
  ];
}

export function countWithin(count: number, containersLeft: number | null): number {
  const capped = containersLeft === null ? count : Math.min(count, containersLeft);
  return Math.max(capped, FEWEST_CONTAINERS);
}

export function countIsCapped(count: number, containersLeft: number | null): boolean {
  return containersLeft !== null && count >= containersLeft;
}
