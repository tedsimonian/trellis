import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Container, GardenSpace, UnitPreferences } from '@trellis/domain';

import { containersFitting } from './add-planting';
import { containerRowFor } from './containers/container-model';
import { BEST_FIT, CAPTION_JOINER } from './copy';

export interface WhereChoice {
  readonly containerId: string;
  readonly label: string;
}

const FEWEST_CHOICES_TO_ASK = 2;

export function whereChoicesFor(
  space: GardenSpace,
  crops: readonly CropRecord[],
  units: UnitPreferences,
): readonly WhereChoice[] {
  const fitting = containersFitting(space, crops);
  if (crops.length === 0 || fitting.length < FEWEST_CHOICES_TO_ASK) return [];
  return fitting.map((container, index) => {
    const label = labelFor(space, container, units);
    return {
      containerId: container.id,
      label: index === 0 ? [label, BEST_FIT].join(CAPTION_JOINER) : label,
    };
  });
}

function labelFor(space: GardenSpace, container: Container, units: UnitPreferences): string {
  const row = containerRowFor(space, container.id, units);
  const parts = row === null ? [container.label] : [row.label, row.caption];
  return parts.join(CAPTION_JOINER);
}
