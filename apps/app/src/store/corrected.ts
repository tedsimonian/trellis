import type { CropRecord } from '@trellis/crop-schema/pure';
import type { CalendarDay, GardenSpace, Planting, StageKey } from '@trellis/domain';
import { standingOn } from '@trellis/task-engine';

import type { WireSeededSeason } from '../generated/seeded-season';

export interface StageCorrection {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly stageKey: StageKey;
  readonly on: CalendarDay;
}

export function stagesAhead(
  crop: CropRecord,
  planting: Planting,
  on: CalendarDay,
): readonly StageKey[] {
  if (planting.status !== 'active') return [];
  const standing = standingOn(crop, planting, on).stageKey;
  const at = crop.stages.findIndex((stage) => stage.stage_key === standing);
  return at < 0 ? [] : crop.stages.slice(at + 1).map((stage) => stage.stage_key);
}

function correctedPlanting(
  planting: Planting,
  crop: CropRecord | undefined,
  correction: StageCorrection,
): Planting {
  if (crop === undefined) return planting;
  if (!stagesAhead(crop, planting, correction.on).includes(correction.stageKey)) return planting;
  return { ...planting, current_stage_key: correction.stageKey, stage_entered_on: correction.on };
}

function correctedSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  correction: StageCorrection,
): GardenSpace {
  if (space.id !== correction.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === correction.plantingId
      ? correctedPlanting(planting, crops.get(planting.crop_slug), correction)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

export function withStageCorrected(
  wire: WireSeededSeason,
  correction: StageCorrection,
): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  const spaces = wire.spaces.map((space) => correctedSpace(space, crops, correction));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}
