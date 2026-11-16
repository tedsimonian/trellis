import {
  containerSchema,
  isPlot,
  type Container,
  type ContainerKind,
  type ContainerType,
  type GardenSpace,
  PLANTER_SIZES,
  planterSides,
  type PlanterSize,
  type UnitPreferences,
  bandById,
  bedVolumeLitres,
  depthBands,
  figureOf,
  lengthBands,
} from '@trellis/domain';

import {
  type AlreadyFilledAnswer,
  type AlreadyGrowingAnswer,
  type GrowingAnswer,
} from '../model/onboarding-answers';
import {
  HOW_BIG_IS_EACH_ONE,
  HOW_BIG_IS_IT,
  SKIP_ANY_YOU_DONT_KNOW,
} from './setup/onboarding-copy';
import { questionsFor, typeQuestion, type Question } from './questions';
import { defaultContainerName, filledAnswered } from './space';

export interface AddContainerAnswers {
  readonly containerKind: ContainerKind | null;
  readonly containerType: ContainerType | null;
  readonly count: number | null;
  readonly planterSize: PlanterSize | null;
  readonly lengthBandId: string | null;
  readonly widthBandId: string | null;
  readonly depthBandId: string | null;
  readonly alreadyFilled: AlreadyFilledAnswer | null;
  readonly alreadyGrowing: AlreadyGrowingAnswer | null;
  readonly growing: readonly GrowingAnswer[];
}

export const NOTHING_SAID: AddContainerAnswers = {
  containerKind: null,
  containerType: null,
  count: null,
  planterSize: null,
  lengthBandId: null,
  widthBandId: null,
  depthBandId: null,
  alreadyFilled: null,
  alreadyGrowing: null,
  growing: [],
};

export const CONTAINERS_ASK = 3;

const ABOUT_THE_CONTAINER = [
  'containerKind',
  'containerType',
  'count',
  'size',
  'alreadyFilled',
  'alreadyGrowing',
] as const;

const SIZE_ANSWERS = ['planterSize', 'lengthBandId', 'widthBandId', 'depthBandId'] as const;

export type SizeAnswerId = (typeof SIZE_ANSWERS)[number];

export type SizeSaid = Readonly<Record<SizeAnswerId, string | null>>;

export function isSizeRow(
  question: Question,
): question is Question & { readonly id: SizeAnswerId } {
  return SIZE_ANSWERS.some((id) => id === question.id);
}

export type ContainerAnswerId = (typeof ABOUT_THE_CONTAINER)[number];

export type ContainerAskScreenModel = Question & { readonly id: ContainerAnswerId };

function aboutTheContainer(question: Question): question is ContainerAskScreenModel {
  return ABOUT_THE_CONTAINER.some((id) => id === question.id);
}

// What setup lets a gardener leave unsaid, and no more: decisions/0036.
const MAY_BE_LEFT_UNSAID: readonly ContainerAnswerId[] = ['containerType', 'alreadyFilled'];

export function mayBeLeftUnsaid(question: ContainerAskScreenModel): boolean {
  return MAY_BE_LEFT_UNSAID.includes(question.id);
}

function askedOf(kind: ContainerKind): (question: Question) => readonly Question[] {
  return (question) =>
    question.id === 'containerKind' ? [question, typeQuestion(kind)] : [question];
}

export function addContainerQuestions(
  space: GardenSpace,
  answers: AddContainerAnswers,
): readonly ContainerAskScreenModel[] {
  const kind = answers.containerKind;
  const asked = questionsFor(space.exposure, kind);
  return (kind === null ? asked : asked.flatMap(askedOf(kind)))
    .map(sizedForMany(answers.count))
    .flatMap(oneSizeScreen)
    .filter(aboutTheContainer);
}

function oneSizeScreen(question: Question, at: number, all: readonly Question[]): Question[] {
  if (!isSizeRow(question)) return [question];
  if (all.findIndex(isSizeRow) !== at) return [];
  const rows = all.filter(isSizeRow);
  return [
    {
      id: 'size',
      question: question.question,
      title: sizeTitleOf(rows),
      body: SKIP_ANY_YOU_DONT_KNOW,
      answered: { kind: 'size', rows },
    },
  ];
}

function sizeTitleOf(rows: readonly Question[]): string {
  return rows.find((row) => row.id === 'planterSize')?.title ?? HOW_BIG_IS_IT;
}

export function sizeSaidOf(answers: AddContainerAnswers): SizeSaid {
  const { planterSize, lengthBandId, widthBandId, depthBandId } = answers;
  return { planterSize, lengthBandId, widthBandId, depthBandId };
}

export function withSizeSaid(answers: AddContainerAnswers, said: SizeSaid): AddContainerAnswers {
  const { planterSize, lengthBandId, widthBandId, depthBandId } = said;
  return {
    ...answers,
    planterSize: PLANTER_SIZES.find((size) => size === planterSize) ?? null,
    lengthBandId,
    widthBandId,
    depthBandId,
  };
}

function sizedForMany(count: number | null): (question: Question) => Question {
  const several = count !== null && count > 1;
  return (question) =>
    several && question.id === 'planterSize'
      ? { ...question, title: HOW_BIG_IS_EACH_ONE }
      : question;
}

export function everythingIsAsked(
  space: GardenSpace,
  answers: AddContainerAnswers,
  at: number,
): boolean {
  return answers.containerKind !== null && at + 1 >= addContainerQuestions(space, answers).length;
}

export function containerFrom(
  space: GardenSpace,
  answers: AddContainerAnswers,
  units: UnitPreferences,
): Container | null {
  const { containerKind, count } = answers;
  if (containerKind === null || count === null) return null;
  const depth = depthOf(answers.depthBandId, units);
  const depthCm = depth === null ? null : depth.depth_cm;
  return containerSchema.parse({
    id: nextContainerId(space),
    kind: containerKind,
    ...typeOf(answers.containerType),
    label: defaultContainerName(
      { kind: containerKind, type: answers.containerType },
      space.containers.map((container) => container.label),
    ),
    quantity: count,
    ...filledAnswered(answers.alreadyFilled),
    ...depth,
    ...sidesOf(containerKind, answers, depthCm, units),
    ...planterOf(containerKind, answers.containerType, answers.planterSize, depthCm),
  });
}

function planterOf(
  kind: ContainerKind,
  type: ContainerType | null,
  size: PlanterSize | null,
  depthCm: number | null,
): Readonly<Record<string, number>> {
  if (isPlot(kind) || size === null) return {};
  const sides = planterSides(size, type);
  return depthCm === null
    ? sides
    : { ...sides, volume_l: bedVolumeLitres(sides.length_cm, sides.width_cm, depthCm) };
}

function typeOf(type: ContainerType | null): { readonly type?: ContainerType } {
  return type === null ? {} : { type };
}

function depthOf(
  depthBandId: string | null,
  units: UnitPreferences,
): { readonly depth_cm: number; readonly depth_band: string } | null {
  if (depthBandId === null) return null;
  const band = bandById(depthBands(units.length), depthBandId);
  return { depth_cm: figureOf(band), depth_band: band.id };
}

function sidesOf(
  kind: ContainerKind,
  answers: AddContainerAnswers,
  depthCm: number | null,
  units: UnitPreferences,
): Readonly<Record<string, unknown>> {
  const { lengthBandId, widthBandId } = answers;
  if (!isPlot(kind) || lengthBandId === null || widthBandId === null) return {};
  const lengths = lengthBands(units.length);
  const long = bandById(lengths, lengthBandId);
  const wide = bandById(lengths, widthBandId);
  const lengthCm = figureOf(long);
  const widthCm = figureOf(wide);
  return {
    length_cm: lengthCm,
    length_band: long.id,
    width_cm: widthCm,
    width_band: wide.id,
    ...volumeOf(lengthCm, widthCm, depthCm),
  };
}

function volumeOf(
  lengthCm: number,
  widthCm: number,
  depthCm: number | null,
): { readonly volume_l?: number } {
  return depthCm === null ? {} : { volume_l: bedVolumeLitres(lengthCm, widthCm, depthCm) };
}

function nextContainerId(space: GardenSpace): string {
  const taken = new Set(space.containers.map((container) => container.id));
  let ordinal = space.containers.length + 1;
  while (taken.has(`${space.id}-container-${String(ordinal)}`)) ordinal += 1;
  return `${space.id}-container-${String(ordinal)}`;
}
