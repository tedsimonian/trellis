import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, UnitPreferences } from '@trellis/domain';

import { SAY_WHAT_YOU_HAVE, SEE_WHAT_YOU_NEED, WHAT_YOU_NEED_TO_GET } from './copy';
import type { Garden } from './garden';
import { containerSpecs, outstandingCount, unansweredCount, type ContainerSpec } from './spec';

export interface SetupCall {
  readonly spaceId: string;
  readonly heading: string;
  readonly label: string;
  readonly caption: string;
}

export function setupCall(garden: Garden, units: UnitPreferences): SetupCall | null {
  const space = garden.spaces.find(
    (candidate) => unansweredCount(containerSpecs(candidate, garden.crops, units)) > 0,
  );
  if (space === undefined) return null;
  return {
    spaceId: space.id,
    heading: WHAT_YOU_NEED_TO_GET,
    label: SEE_WHAT_YOU_NEED,
    caption: SAY_WHAT_YOU_HAVE,
  };
}

export interface SetupScreen {
  readonly spaceId: string;
  readonly name: string;
  readonly specs: readonly ContainerSpec[];
  readonly outstanding: number;
}

export function setupScreen(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
): SetupScreen {
  const specs = containerSpecs(space, crops, units);
  return {
    spaceId: space.id,
    name: space.name,
    specs,
    outstanding: outstandingCount(specs),
  };
}
