import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Container, ContainerKind, GardenSpace, Planting } from '@trellis/domain';
import { isContainerResting, isResting } from '@trellis/domain';

import type { Garden } from './garden';
import { stripStageWord } from './copy';
import { drawnStateOf, isInTheGround, PLANNED } from './stage/growth-stage';
import { shapeOf, type StageShape } from './stage/stage-shape';

export interface StripPot {
  readonly key: string;
  readonly spaceId: string;
  readonly plantingId: string;
  readonly kind: ContainerKind;
  readonly count: number;
  readonly cropName: string;
  readonly stage: string;
  readonly shape: StageShape;
  readonly tint: string;
  readonly planned: boolean;
}

const ENDED: ReadonlySet<Planting['status']> = new Set(['harvested', 'failed', 'removed']);

function leadPlanting(plantings: readonly Planting[]): Planting | null {
  const live = plantings.filter((planting) => !ENDED.has(planting.status));
  return live.find((planting) => isInTheGround(drawnStateOf(planting))) ?? live[0] ?? null;
}

function potFrom(
  space: GardenSpace,
  container: Container,
  lead: Planting,
  crop: CropRecord,
): StripPot {
  const state = drawnStateOf(lead);
  const planned = state === PLANNED;
  return {
    key: `${space.id}:${container.id}`,
    spaceId: space.id,
    plantingId: lead.id,
    kind: container.kind,
    count: container.quantity,
    cropName: crop.common_name,
    stage: stripStageWord(planned ? null : lead.current_stage_key),
    shape: shapeOf(lead),
    tint: crop.appearance.crop_part,
    planned,
  };
}

function potOf(space: GardenSpace, container: Container, crops: Garden['crops']): StripPot | null {
  const lead = leadPlanting(
    space.plantings.filter((planting) => planting.container_id === container.id),
  );
  const crop = lead === null ? undefined : crops.get(lead.crop_slug);
  return lead === null || crop === undefined ? null : potFrom(space, container, lead, crop);
}

function potsOf(space: GardenSpace, crops: Garden['crops']): readonly StripPot[] {
  if (isResting(space)) return [];
  return space.containers
    .filter((container) => !isContainerResting(container))
    .flatMap((container) => potOf(space, container, crops) ?? []);
}

export function gardenStrip(garden: Garden): readonly StripPot[] {
  return garden.spaces.flatMap((space) => potsOf(space, garden.crops));
}
