import {
  CONTAINER_TYPES_BY_KIND,
  isPlot,
  type ContainerKind,
  type Exposure,
} from '@trellis/domain';

import { LENGTH, SUN, WIDTH } from './copy';

import {
  ABOVE_LABEL,
  ACROSS_THE_TOP,
  ALREADY_FILLED_LABEL,
  ALREADY_GROWING_LABEL,
  ANYTHING_OVER_BODY,
  ANYTHING_OVER_THE_TOP,
  ANYTHING_TALL_BESIDE_IT,
  ANYTHING_TALL_BODY,
  BESIDE_LABEL,
  CONTAINER_CHOICE_LABEL,
  CONTAINER_TYPE_LABEL,
  DO_YOU_HAVE_A_GROW_LIGHT,
  GROW_LIGHT_LABEL,
  HOURS_OF_SUN_ON_A_SUNNY_DAY,
  HOW_BIG_IS_IT,
  HOW_MANY,
  IF_IT_NEEDS_FILLING,
  IF_SOMETHING_IS_GROWING,
  IS_ANYTHING_GROWING_IN_IT,
  IS_THERE_SOIL_IN_IT_ALREADY,
  MATERIAL_LABEL,
  NEAR_ENOUGH_IS_FINE,
  NO_NEED_TO_BE_SURE,
  SHADED_FROM_OUTSIDE,
  SHADED_FROM_OUTSIDE_BODY,
  SOIL_DEPTH,
  SUN_HOURS_LABEL,
  THE_WINDOW_IT_SITS_BY,
  WHAT_A_GROW_LIGHT_IS,
  WHAT_IS_IT_MADE_OF,
  WHAT_IS_IT_MOST_LIKE,
  WHAT_IT_GROWS_IN,
  WHAT_IT_SITS_IN,
  WHICH_WAY_THE_WINDOW_FACES,
  WINDOW_LABEL,
} from './onboarding-copy';
import {
  ABOVE_ANSWERS,
  ALREADY_FILLED_ANSWERS,
  ALREADY_GROWING_ANSWERS,
  BESIDE_ANSWERS,
  GROW_LIGHT_ANSWERS,
  MATERIAL_ANSWERS,
  SUN_HOURS_ANSWERS,
  WINDOW_ANSWERS,
} from '../model/answers';

export type QuestionId =
  | 'containerKind'
  | 'containerType'
  | 'material'
  | 'count'
  | 'lengthBandId'
  | 'widthBandId'
  | 'planterSize'
  | 'depthBandId'
  | 'alreadyFilled'
  | 'alreadyGrowing'
  | 'sunHours'
  | 'window'
  | 'growLight'
  | 'beside'
  | 'above';

export interface ChoiceOption {
  readonly value: string;
  readonly label: string;
}

export type Dimension = 'length' | 'width' | 'depth';

export type Answered =
  | { readonly kind: 'choice'; readonly options: readonly ChoiceOption[] }
  | { readonly kind: 'band'; readonly dimension: Dimension }
  | { readonly kind: 'planter' }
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

function isUnderCover(exposure: Exposure): boolean {
  return exposure !== 'outdoor';
}

const FEWEST_CONTAINERS = 1;

export const COUNT_OPENS_AT = FEWEST_CONTAINERS;

const ALREADY_FILLED_OPTIONS: readonly ChoiceOption[] = ALREADY_FILLED_ANSWERS.map((value) => ({
  value,
  label: ALREADY_FILLED_LABEL[value],
}));

const FILLED_QUESTION: Question = {
  id: 'alreadyFilled',
  question: 6,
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
  question: 6,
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
  title: SUN,
  body: HOURS_OF_SUN_ON_A_SUNNY_DAY,
  answered: { kind: 'choice', options: SUN_OPTIONS },
};

export const WINDOW_QUESTION: Question = {
  id: 'window',
  question: 3,
  title: WHICH_WAY_THE_WINDOW_FACES,
  body: THE_WINDOW_IT_SITS_BY,
  answered: {
    kind: 'choice',
    options: WINDOW_ANSWERS.map((value) => ({ value, label: WINDOW_LABEL[value] })),
  },
};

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

const BESIDE_OPTIONS: readonly ChoiceOption[] = BESIDE_ANSWERS.map((value) => ({
  value,
  label: BESIDE_LABEL[value],
}));

const ABOVE_OPTIONS: readonly ChoiceOption[] = ABOVE_ANSWERS.map((value) => ({
  value,
  label: ABOVE_LABEL[value],
}));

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

const MATERIAL_OPTIONS: readonly ChoiceOption[] = MATERIAL_ANSWERS.map((value) => ({
  value,
  label: MATERIAL_LABEL[value],
}));

const MATERIAL_QUESTION: Question = {
  id: 'material',
  question: 1,
  title: WHAT_IS_IT_MADE_OF,
  body: NO_NEED_TO_BE_SURE,
  answered: { kind: 'choice', options: MATERIAL_OPTIONS },
};

const COUNT_QUESTION: Question = {
  id: 'count',
  question: 1,
  title: HOW_MANY,
  body: null,
  answered: { kind: 'count' },
};

function sizeQuestions(kind: ContainerKind): readonly Question[] {
  const depth: Question = {
    id: 'depthBandId',
    question: 2,
    title: SOIL_DEPTH,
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

export function questionsFor(
  exposure: Exposure,
  containerKind: ContainerKind | null,
): readonly Question[] {
  if (containerKind === null) return [containerQuestion(exposure), COUNT_QUESTION];
  const detail: readonly Question[] = isPlot(containerKind)
    ? [COUNT_QUESTION]
    : [MATERIAL_QUESTION, COUNT_QUESTION];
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
    containerQuestion(exposure),
    ...detail,
    ...sizeQuestions(containerKind),
    SUN_QUESTION,
    ...closing,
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
