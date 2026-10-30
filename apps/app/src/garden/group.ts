import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type ClimateCell,
  type GardenSpace,
  type Planting,
  type PlantingStatus,
  type PositiveInt,
  positiveInt,
} from '@trellis/domain';

import { cropLook, type CropLook } from './crop-icon';
import { batchRowLabel, plantRowLabel } from './copy';
import { sowingClosedOn } from './sowing-closed';
import { stageBarFor, type StageBar } from './stage-bar';
import {
  drawnStateOf,
  isInTheGround,
  PLANNED,
  type DrawnState,
  type GroupState,
  type GrowthStage,
} from './stage';

export interface PlantGroup {
  readonly plantingId: string;
  readonly containerId: string;
  readonly cropName: string;
  readonly look: CropLook;
  readonly count: number;
  readonly state: GroupState;
  readonly label: string;
  readonly bar: StageBar | null;
  readonly shownCount: number | null;
}

export const GROUP_FLOOR = 1;

export const GROUP_STEP = 1;

export function countAfterStep(count: number, step: number): PositiveInt {
  return positiveInt(Math.max(GROUP_FLOOR, count + step));
}

export function stepIsSpent(count: number, step: number): boolean {
  return countAfterStep(count, step) === count;
}

const ENDING_BY_STATUS: Readonly<Record<PlantingStatus, GroupState | null>> = {
  planned: null,
  active: null,
  overwintering: null,
  dormant: null,
  harvested: 'finished',
  failed: 'failed',
  removed: 'finished',
};

const STATE_BY_GROWTH: Readonly<Record<GrowthStage, GroupState>> = {
  sown: 'sown',
  seedling: 'growing',
  growing: 'growing',
  ready: 'growing',
  spent: 'spent',
};

function groupStateOf(planting: Planting, closedOn: string | null): GroupState {
  const drawn: DrawnState = drawnStateOf(planting);
  if (!isInTheGround(drawn)) return closedOn === null ? PLANNED : 'shut';
  return ENDING_BY_STATUS[planting.status] ?? STATE_BY_GROWTH[drawn];
}

function labelInBatch(label: string, planting: Planting, ordinal: number): string {
  return ordinal === NOT_A_BATCH ? label : batchRowLabel(label, planting.started_on, ordinal);
}

function groupOf(
  planting: Planting,
  crop: CropRecord | undefined,
  where: { readonly ordinal: number; readonly closedOn: string | null },
): PlantGroup | null {
  if (crop === undefined) return null;
  const state = groupStateOf(planting, where.closedOn);
  const label = plantRowLabel(crop.common_name, state);
  return {
    plantingId: planting.id,
    containerId: planting.container_id,
    cropName: crop.common_name,
    look: cropLook(crop),
    count: planting.quantity,
    state,
    bar: stageBarFor(planting),
    shownCount: state === COUNTED ? planting.quantity : null,
    label: labelInBatch(label, planting, where.ordinal),
  };
}

const COUNTED: GroupState = 'growing';

const NOT_A_BATCH = 0;

function plantingsByCropAndContainer(space: GardenSpace): ReadonlyMap<string, readonly string[]> {
  const held = new Map<string, string[]>();
  for (const planting of space.plantings) {
    const key = `${planting.container_id}\u0000${planting.crop_slug}`;
    const ids = held.get(key) ?? [];
    ids.push(planting.id);
    held.set(key, ids);
  }
  return held;
}

function batchOrdinals(space: GardenSpace): ReadonlyMap<string, number> {
  const ordinals = new Map<string, number>();
  for (const ids of plantingsByCropAndContainer(space).values()) {
    if (ids.length < 2) continue;
    ids.forEach((id, index) => ordinals.set(id, index + 1));
  }
  return ordinals;
}

export function plantGroups(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  climate: ClimateCell,
  today: CalendarDay,
): readonly PlantGroup[] {
  const ordinals = batchOrdinals(space);
  const groups: PlantGroup[] = [];
  for (const planting of space.plantings) {
    const crop = crops.get(planting.crop_slug);
    const group = groupOf(planting, crop, {
      ordinal: ordinals.get(planting.id) ?? NOT_A_BATCH,
      closedOn: sowingClosedOn(planting, crop, climate, space, space.containers, today),
    });
    if (group !== null) groups.push(group);
  }
  return groups;
}

export function groupNamed(groups: readonly PlantGroup[], plantingId: string): PlantGroup | null {
  return groups.find((group) => group.plantingId === plantingId) ?? null;
}
