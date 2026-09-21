import {
  containerSchema,
  isPlot,
  type Container,
  type ContainerKind,
  type GardenSpace,
  type UnitPreferences,
} from '@trellis/domain';

import {
  materialFrom,
  type AlreadyFilledAnswer,
  type AlreadyGrowingAnswer,
  type MaterialAnswer,
} from '../model/answers';
import { bandById, bedVolumeLitres, depthBands, figureOf, lengthBands } from './bands';
import { questionsFor, type Question } from './questions';
import { spaceLabelFor } from './space';

export interface AddContainerAnswers {
  readonly containerKind: ContainerKind | null;
  readonly material: MaterialAnswer | null;
  readonly count: number | null;
  readonly lengthBandId: string | null;
  readonly widthBandId: string | null;
  readonly depthBandId: string | null;
  readonly alreadyFilled: AlreadyFilledAnswer | null;
  readonly alreadyGrowing: AlreadyGrowingAnswer | null;
  readonly growing: readonly string[];
}

export const NOTHING_SAID: AddContainerAnswers = {
  containerKind: null,
  material: null,
  count: null,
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
  'material',
  'count',
  'lengthBandId',
  'widthBandId',
  'depthBandId',
  'alreadyFilled',
  'alreadyGrowing',
] as const;

export type ContainerAnswerId = (typeof ABOUT_THE_CONTAINER)[number];

export type ContainerAskScreen = Question & { readonly id: ContainerAnswerId };

function aboutTheContainer(question: Question): question is ContainerAskScreen {
  return ABOUT_THE_CONTAINER.some((id) => id === question.id);
}

export function addContainerQuestions(
  space: GardenSpace,
  answers: AddContainerAnswers,
): readonly ContainerAskScreen[] {
  return questionsFor(space.exposure, answers.containerKind).filter(aboutTheContainer);
}

export function containerIsDescribed(space: GardenSpace, answers: AddContainerAnswers): boolean {
  return (
    answers.containerKind !== null &&
    addContainerQuestions(space, answers).every((question) => answers[question.id] !== null)
  );
}

export function containerFrom(
  space: GardenSpace,
  answers: AddContainerAnswers,
  units: UnitPreferences,
): Container | null {
  const { containerKind, count, depthBandId, alreadyFilled } = answers;
  if (containerKind === null || count === null || depthBandId === null) return null;
  if (alreadyFilled === null) return null;
  const label = spaceLabelFor(containerKind, count).toLowerCase();
  return containerSchema.parse({
    id: nextContainerId(space),
    kind: containerKind,
    ...materialOf(answers.material),
    label,
    quantity: count,
    already_filled: alreadyFilled === 'yes',
    ...depthOf(depthBandId, units),
    ...sidesOf(containerKind, answers, units),
  });
}

function materialOf(answer: MaterialAnswer | null): Readonly<Record<string, unknown>> {
  const material = answer === null ? undefined : materialFrom(answer);
  return material === undefined ? {} : { material };
}

function depthOf(depthBandId: string, units: UnitPreferences): Readonly<Record<string, unknown>> {
  const band = bandById(depthBands(units.length), depthBandId);
  return { depth_cm: figureOf(band), depth_band: band.id };
}

function sidesOf(
  kind: ContainerKind,
  answers: AddContainerAnswers,
  units: UnitPreferences,
): Readonly<Record<string, unknown>> {
  const { lengthBandId, widthBandId, depthBandId } = answers;
  if (!isPlot(kind) || lengthBandId === null || widthBandId === null || depthBandId === null) {
    return {};
  }
  const lengths = lengthBands(units.length);
  const long = bandById(lengths, lengthBandId);
  const wide = bandById(lengths, widthBandId);
  const lengthCm = figureOf(long);
  const widthCm = figureOf(wide);
  const depthCm = figureOf(bandById(depthBands(units.length), depthBandId));
  return {
    length_cm: lengthCm,
    length_band: long.id,
    width_cm: widthCm,
    width_band: wide.id,
    volume_l: bedVolumeLitres(lengthCm, widthCm, depthCm),
  };
}

function nextContainerId(space: GardenSpace): string {
  const taken = new Set(space.containers.map((container) => container.id));
  let ordinal = space.containers.length + 1;
  while (taken.has(`${space.id}-container-${String(ordinal)}`)) ordinal += 1;
  return `${space.id}-container-${String(ordinal)}`;
}
