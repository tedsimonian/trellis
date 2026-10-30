import type { ContainerKind, GardenSpace, Planting, StageKey } from '@trellis/domain';
import { isContainerResting, isResting } from '@trellis/domain';

import type { Garden } from './garden';
import { stripStageWord } from './copy';
import { drawnStateOf, isInTheGround, PLANNED } from './stage';

export interface StripPot {
  readonly key: string;
  readonly spaceId: string;
  readonly plantingId: string;
  readonly kind: ContainerKind;
  readonly count: number;
  readonly slug: string;
  readonly cropName: string;
  readonly stage: string;
  readonly planned: boolean;
}

const ENDED: ReadonlySet<Planting['status']> = new Set(['harvested', 'failed', 'removed']);

function leadPlanting(plantings: readonly Planting[]): Planting | null {
  const live = plantings.filter((planting) => !ENDED.has(planting.status));
  return live.find((planting) => isInTheGround(drawnStateOf(planting))) ?? live[0] ?? null;
}

function potsOf(space: GardenSpace, crops: Garden['crops']): readonly StripPot[] {
  if (isResting(space)) return [];
  return space.containers.flatMap((container) => {
    if (isContainerResting(container)) return [];
    const lead = leadPlanting(
      space.plantings.filter((planting) => planting.container_id === container.id),
    );
    const crop = lead === null ? undefined : crops.get(lead.crop_slug);
    if (lead === null || crop === undefined) return [];
    const planned = drawnStateOf(lead) === PLANNED;
    const stage: StageKey = lead.current_stage_key;
    return [
      {
        key: `${space.id}:${container.id}`,
        spaceId: space.id,
        plantingId: lead.id,
        kind: container.kind,
        count: container.quantity,
        slug: crop.slug,
        cropName: crop.common_name,
        stage: stripStageWord(planned ? null : stage),
        planned,
      },
    ];
  });
}

export function gardenStrip(garden: Garden): readonly StripPot[] {
  return garden.spaces.flatMap((space) => potsOf(space, garden.crops));
}
