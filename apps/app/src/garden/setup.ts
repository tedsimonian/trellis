import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, UnitPreferences } from '@trellis/domain';

import {
  DO_YOU_HAVE_PLANTERS,
  SAY_WHAT_YOU_HAVE,
  SEE_WHAT_YOU_NEED,
  WHAT_YOU_NEED_TO_GET,
  planterQuestionLine,
} from './copy';
import type { Garden } from './garden';
import { containerSpecs, outstandingCount, unansweredCount, type ContainerSpec } from './spec';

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
}

export function unansweredMarks(garden: Garden, units: UnitPreferences): readonly UnansweredMark[] {
  return garden.spaces.flatMap((space) =>
    containerSpecs(space, garden.crops, units)
      .filter((spec) => spec.mark === 'not_said')
      .map((spec) => ({ spaceId: space.id, plantingId: spec.plantingId })),
  );
}

export function unansweredPlantingIds(garden: Garden, units: UnitPreferences): readonly string[] {
  return unansweredMarks(garden, units).map((unanswered) => unanswered.plantingId);
}

export interface PlanterQuestion {
  readonly spaceId: string;
  readonly heading: string;
  readonly line: string;
  readonly unanswered: readonly UnansweredMark[];
}

export function planterQuestion(garden: Garden, units: UnitPreferences): PlanterQuestion | null {
  const unanswered = unansweredMarks(garden, units);
  const first = unanswered[0];
  if (first === undefined) return null;
  return {
    spaceId: first.spaceId,
    heading: DO_YOU_HAVE_PLANTERS,
    line: planterQuestionLine(unanswered.length),
    unanswered,
  };
}

export interface SetupScreenModel {
  readonly spaceId: string;
  readonly name: string;
  readonly specs: readonly ContainerSpec[];
  readonly outstanding: number;
}

export function setupScreen(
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
