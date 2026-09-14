import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, UnitPreferences } from '@trellis/domain';

import { LETS_GO_TO_SETUP, STILL_TO_SET_UP } from './copy';
import { containerSpecs, outstandingCount, type ContainerSpec } from './spec';

export interface SetupCall {
  readonly label: string;
  readonly caption: string;
}

export function setupCall(outstanding: number): SetupCall | null {
  if (outstanding <= 0) return null;
  return { label: LETS_GO_TO_SETUP, caption: STILL_TO_SET_UP };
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
