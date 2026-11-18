import type { GardenSpace, UnitPreferences } from '@trellis/domain';

import { now } from '../../device/clock';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { deviceDateOf, type DeviceInstant } from '../../model/calendar';
import type { ContainerPlan } from '../../model/onboarding-answers';
import { spaceFrom, type CompletedAnswers } from './space-from-answers';
import { unusedSpaceId } from './unused-space-id';

export interface SpaceToBuild {
  readonly answers: CompletedAnswers;
  readonly plans: readonly ContainerPlan[];
  readonly units: UnitPreferences;
  readonly spaces: readonly GardenSpace[];
  readonly at: DeviceInstant;
}

/**
 * Builds the space a finished setup describes, planned on the day the gardener is on, or null when
 * the answers make no valid space.
 */
export function builtSpace(input: SpaceToBuild): GardenSpace | null {
  const { answers, plans, units, spaces, at } = input;
  try {
    return spaceFrom({
      id: unusedSpaceId(
        now(),
        spaces.map((space) => space.id),
      ),
      answers,
      plans,
      units,
      takenNames: spaces.map((space) => space.name),
      plannedOn: deviceDateOf(at),
      catalogue: CROP_CATALOGUE,
    });
  } catch {
    return null;
  }
}
