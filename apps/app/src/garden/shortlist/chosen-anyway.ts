import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  parseIsoDate,
  type ClimateCell,
  type GardenSpace,
  type Planting,
  type UnitPreferences,
} from '@trellis/domain';

import { lengthIn } from '../containers/length-in';
import { struggleFor, type Struggle } from './shortlist';
import { containerNameFor, factsForSpace } from '../add-planting';
import { PLANNED } from '../stage/growth-stage';

export function chosenAnyway(
  planting: Planting,
  crop: CropRecord | undefined,
  space: GardenSpace,
  climate: ClimateCell,
  units: UnitPreferences,
): Struggle | null {
  if (crop === undefined || planting.status !== PLANNED) return null;
  const chosenOn = parseIsoDate(planting.stage_entered_on);
  const container = space.containers.find((one) => one.id === planting.container_id) ?? null;
  return struggleFor(
    crop,
    factsForSpace(space, climate, chosenOn, container),
    (centimetres) => lengthIn(centimetres, units),
    containerNameFor(space, container),
  );
}
