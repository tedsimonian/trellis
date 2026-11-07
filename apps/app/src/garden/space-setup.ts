import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, UnitPreferences } from '@trellis/domain';

import {
  PLANTER_QUESTION_LINE,
  SAY_WHAT_YOU_HAVE,
  SEE_WHAT_YOU_NEED,
  WHAT_YOU_NEED_TO_GET,
  planterQuestionHeading,
  planterQuestionNames,
  plantersLine,
} from './copy';
import type { Garden } from './garden';
import {
  containerSpecs,
  outstandingCount,
  unansweredCount,
  type ContainerSpec,
} from './containers/container-spec';

export interface SetupCall {
  readonly spaceId: string;
  readonly heading: string;
  readonly label: string;
  readonly caption: string;
}

function unanswered(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
): boolean {
  return unansweredCount(containerSpecs(space, crops, units)) > 0;
}

export function setupCallFor(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
): SetupCall | null {
  if (!unanswered(space, crops, units)) return null;
  return {
    spaceId: space.id,
    heading: WHAT_YOU_NEED_TO_GET,
    label: SEE_WHAT_YOU_NEED,
    caption: SAY_WHAT_YOU_HAVE,
  };
}

export interface UnansweredMark {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly cropName: string;
}

function containerMarks(
  garden: Garden,
  units: UnitPreferences,
  keep: (spec: ContainerSpec) => boolean,
): readonly UnansweredMark[] {
  return garden.spaces.flatMap((space) =>
    containerSpecs(space, garden.crops, units)
      .filter(keep)
      .map((spec) => ({ spaceId: space.id, plantingId: spec.plantingId, cropName: spec.cropName })),
  );
}

export function unansweredMarks(garden: Garden, units: UnitPreferences): readonly UnansweredMark[] {
  return containerMarks(garden, units, (spec) => spec.mark === 'not_said');
}

function cropNamesOf(marks: readonly UnansweredMark[]): readonly string[] {
  return [...new Set(marks.map((mark) => mark.cropName))];
}

export interface PlanterLine {
  readonly spaceId: string;
  readonly label: string;
}

export function planterLine(garden: Garden, units: UnitPreferences): PlanterLine | null {
  const planted = containerMarks(garden, units, () => true);
  const first = planted[0];
  if (first === undefined) return null;
  return { spaceId: first.spaceId, label: plantersLine(planted.length, cropNamesOf(planted)) };
}

export function unansweredPlantingIds(garden: Garden, units: UnitPreferences): readonly string[] {
  return unansweredMarks(garden, units).map((unanswered) => unanswered.plantingId);
}

export interface PlanterQuestion {
  readonly spaceId: string;
  readonly heading: string;
  readonly names: string;
  readonly line: string;
  readonly unanswered: readonly UnansweredMark[];
}

export function planterQuestion(garden: Garden, units: UnitPreferences): PlanterQuestion | null {
  const unanswered = unansweredMarks(garden, units);
  const first = unanswered[0];
  if (first === undefined) return null;
  return {
    spaceId: first.spaceId,
    heading: planterQuestionHeading(unanswered.length),
    names: planterQuestionNames(cropNamesOf(unanswered)),
    line: PLANTER_QUESTION_LINE,
    unanswered,
  };
}

export interface SetupScreenModel {
  readonly spaceId: string;
  readonly name: string;
  readonly specs: readonly ContainerSpec[];
  readonly outstanding: number;
}

export function setupScreenModel(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
): SetupScreenModel {
  const specs = containerSpecs(space, crops, units);
  return {
    spaceId: space.id,
    name: space.name,
    specs,
    outstanding: outstandingCount(specs),
  };
}
