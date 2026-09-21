import { isPlot, type ContainerKind, type Exposure } from '@trellis/domain';

import { LENGTH, SUN, WIDTH } from './copy';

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
  HOW_MANY,
  IF_IT_NEEDS_FILLING,
  IF_SOMETHING_IS_GROWING,
  IS_ANYTHING_GROWING_IN_IT,
  IS_THERE_SOIL_IN_IT_ALREADY,
  MATERIAL_LABEL,
  NEAR_ENOUGH_IS_FINE,
  NEAR_ENOUGH_ON_A_BRIGHT_DAY,
  NO_NEED_TO_BE_SURE,
  SHADED_FROM_OUTSIDE,
  SHADED_FROM_OUTSIDE_BODY,
  SOIL_DEPTH,
  SUN_HOURS_LABEL,
  WHAT_IS_IT_MADE_OF,
  WHAT_IT_GROWS_IN,
  WHAT_IT_SITS_IN,
} from './onboarding-copy';
import {
  ABOVE_ANSWERS,
  ALREADY_FILLED_ANSWERS,
  ALREADY_GROWING_ANSWERS,
  BESIDE_ANSWERS,
  MATERIAL_ANSWERS,
  SUN_HOURS_ANSWERS,
  type OnboardingAnswers,
} from '../model/answers';

export type QuestionId =
  | 'containerKind'
  | 'material'
  | 'count'
  | 'lengthBandId'
  | 'widthBandId'
  | 'depthBandId'
  | 'alreadyFilled'
  | 'alreadyGrowing'
  | 'sunHours'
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
  | { readonly kind: 'count' };

export interface Question {
  readonly id: QuestionId;
  readonly question: number;
  readonly title: string;
  readonly body: string | null;
  readonly answered: Answered;
}

// Ground indoors is not a thing a gardener has, so indoors offers the one kind it can.
const KINDS_BY_EXPOSURE: Readonly<Record<Exposure, readonly ContainerKind[]>> = {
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
  body: NEAR_ENOUGH_ON_A_BRIGHT_DAY,
  answered: { kind: 'choice', options: SUN_OPTIONS },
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
  if (!isPlot(kind)) return [depth];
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

export function onboardingQuestionsFor(
  exposure: Exposure,
  containerKind: ContainerKind | null,
): readonly SettingUpQuestion[] {
  const asked = questionsFor(exposure, containerKind).filter(askedWhileSettingUp);
  if (containerKind !== null && isPlot(containerKind)) return asked;
  return asked.filter((question) => question.id !== 'alreadyFilled');
}

const ASKED_WHILE_SETTING_UP = [
  'containerKind',
  'material',
  'count',
  'lengthBandId',
  'widthBandId',
  'depthBandId',
  'alreadyFilled',
] as const satisfies readonly QuestionId[];

export type SettingUpQuestionId = (typeof ASKED_WHILE_SETTING_UP)[number];

export type SettingUpQuestion = Question & { readonly id: SettingUpQuestionId };

function askedWhileSettingUp(question: Question): question is SettingUpQuestion {
  return (ASKED_WHILE_SETTING_UP as readonly QuestionId[]).includes(question.id);
}

export function questionAt(answers: OnboardingAnswers, index: number): SettingUpQuestion | null {
  if (answers.exposure === null) return null;
  return onboardingQuestionsFor(answers.exposure, answers.containerKind)[index] ?? null;
}

export function countWithin(count: number, containersLeft: number | null): number {
  const capped = containersLeft === null ? count : Math.min(count, containersLeft);
  return Math.max(capped, FEWEST_CONTAINERS);
}

export function countIsCapped(count: number, containersLeft: number | null): boolean {
  return containersLeft !== null && count >= containersLeft;
}

export function askedNumber(questions: readonly Question[], question: number): number {
  const asked: number[] = [];
  for (const one of questions) if (!asked.includes(one.question)) asked.push(one.question);
  return asked.indexOf(question) + 1;
}
