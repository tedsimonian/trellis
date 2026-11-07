import type { CropRecord } from '@trellis/crop-schema/pure';
import { takesRoom, type ClimateCell, type GardenSpace, type GrowLight } from '@trellis/domain';

import type { SaySnackbar } from '../../ui/snackbar';
import { lightStruggleFor } from './conditions';
import { factsForSpace } from '../add-planting';
import { plantNeedsAGrowLightLine, plantNeedsSunLine } from '../setup/onboarding-copy';

export type LightChange =
  | { readonly kind: 'sun'; readonly hours: number | undefined }
  | { readonly kind: 'growLight'; readonly growLight: GrowLight };

export interface LightWarningInput {
  readonly space: GardenSpace;
  readonly change: LightChange;
  readonly catalogue: Readonly<Record<string, CropRecord>>;
  readonly climate: ClimateCell;
  readonly today: Date;
}

export function plantsThatNoLongerFit(input: LightWarningInput): readonly string[] {
  const { space, change, catalogue, climate, today } = input;
  const before = factsForSpace(space, climate, today);
  const after =
    change.kind === 'sun'
      ? { ...before, sunHours: change.hours }
      : { ...before, light: { growLight: change.growLight } };
  const slugs = new Set(space.plantings.filter(takesRoom).map((planting) => planting.crop_slug));
  return [...slugs].flatMap((slug) => {
    const crop = catalogue[slug];
    if (crop === undefined) return [];
    if (lightStruggleFor(crop, before) !== null) return [];
    const struggle = lightStruggleFor(crop, after);
    if (struggle === null) return [];
    return [
      struggle.kind === 'needs_a_grow_light'
        ? plantNeedsAGrowLightLine(crop.common_name)
        : plantNeedsSunLine(crop.common_name, crop.suitability.sun_hours_min),
    ];
  });
}

export function sayWhoNoLongerFits(say: SaySnackbar, input: LightWarningInput): void {
  const lines = plantsThatNoLongerFit(input);
  if (lines.length > 0) say(lines.join(' '));
}
