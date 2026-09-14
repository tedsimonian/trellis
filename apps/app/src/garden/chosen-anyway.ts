import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  parseIsoDate,
  type ClimateCell,
  type GardenSpace,
  type Planting,
  type UnitPreferences,
} from '@trellis/domain';

import { lengthIn } from '../onboarding/bands';
import { struggleFor, type Struggle } from '../onboarding/shortlist';
import { containerNameFor, factsForSpace } from './add-planting';
import { PLANNED } from './stage';

export function chosenAnyway(
  planting: Planting,
  crop: CropRecord | undefined,
  space: GardenSpace,
  climate: ClimateCell,
  units: UnitPreferences,
): Struggle | null {
  if (crop === undefined || planting.status !== PLANNED) return null;
  const chosenOn = parseIsoDate(planting.stage_entered_on);
  return struggleFor(
    crop,
    factsForSpace(space, climate, chosenOn),
    (centimetres) => lengthIn(centimetres, units),
    containerNameFor(space),
  );
}
