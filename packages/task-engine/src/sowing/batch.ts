import { type CalendarDay, type GardenSpace, type Planting, positiveInt } from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { stageASowingEnters } from '../stage.js';

export interface SuccessionSowing {
  readonly dueOn: CalendarDay;
  readonly afterPlantingId: string;
  readonly on: CalendarDay;
}

export function batchPlantingId(spaceId: string, cropSlug: string, dueOn: CalendarDay): string {
  return `${spaceId}-${cropSlug}-batch-${dueOn}`;
}

function batchFollowing(
  id: string,
  after: Planting,
  stageKey: Planting['current_stage_key'],
  sowing: SuccessionSowing,
): Planting {
  return {
    id,
    container_id: after.container_id,
    crop_slug: after.crop_slug,
    ...(after.cultivar === undefined ? {} : { cultivar: after.cultivar }),
    quantity: after.quantity,
    source: 'seed',
    status: 'active',
    current_stage_key: stageKey,
    stage_entered_on: sowing.on,
    started_on: sowing.on,
    raised_under_cover: false,
    hardening_off_days_done: 0,
    planting_year_index: positiveInt(1),
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
}

export function batchSownBySuccession(
  space: GardenSpace,
  crop: CropRecord,
  sowing: SuccessionSowing,
): Planting | null {
  const id = batchPlantingId(space.id, crop.slug, sowing.dueOn);
  if (space.plantings.some((planting) => planting.id === id)) return null;
  const after = space.plantings.find((planting) => planting.id === sowing.afterPlantingId);
  if (after === undefined) return null;
  const stage = stageASowingEnters(crop.stages, 'sow.direct');
  if (stage === undefined) return null;
  return batchFollowing(id, after, stage.stage_key, sowing);
}

export function spaceAfterSuccessionSowing(
  space: GardenSpace,
  crop: CropRecord,
  sowing: SuccessionSowing,
): GardenSpace {
  const batch = batchSownBySuccession(space, crop, sowing);
  return batch === null ? space : { ...space, plantings: [...space.plantings, batch] };
}
