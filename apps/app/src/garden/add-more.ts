import type { CropRecord } from '@trellis/crop-schema/pure';
import { takesRoom, type Container, type GardenSpace, type Planting } from '@trellis/domain';
import { capacityFor, type Capacity, type CapacityBasis } from '@trellis/task-engine';

import type { CalloutAppearance } from '../ui/callout-appearance';
import {
  moreThanFitsLine,
  noCountForTheDepthLine,
  noCountForTheKindLine,
  noRoomHereLine,
  roomHereLine,
} from './copy';
import type { Garden } from './garden';

export interface AddMoreNote extends CalloutAppearance {
  readonly sentence: string;
}

export interface AddMoreForm {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly cropName: string;
  readonly spaceName: string;
  readonly containerLabel: string;
  readonly standing: number;
  readonly adding: number;
  readonly note: AddMoreNote;
}

function sharingOf(space: GardenSpace, containerId: string): number {
  return space.plantings.filter(
    (planting) => planting.container_id === containerId && takesRoom(planting),
  ).length;
}

function gateNote(capacity: Capacity, cropName: string): AddMoreNote | null {
  if (capacity.conditions.material === 'unmet') {
    return { hue: 'due', mark: 'alert', sentence: noCountForTheKindLine(cropName) };
  }
  if (capacity.conditions.depth === 'unmet') {
    return { hue: 'due', mark: 'alert', sentence: noCountForTheDepthLine(cropName) };
  }
  return null;
}

const NO_ROOM_LEFT = 0;

interface RoomRequest {
  readonly fits: number;
  readonly room: number;
  readonly total: number;
  readonly adding: number;
}

function roomNote(request: RoomRequest, basis: CapacityBasis): AddMoreNote {
  const { fits, room, total, adding } = request;
  if (room <= NO_ROOM_LEFT) {
    return { hue: 'due', mark: 'alert', sentence: noRoomHereLine(total, basis) };
  }
  if (adding > room) {
    return { hue: 'due', mark: 'alert', sentence: moreThanFitsLine(fits, basis) };
  }
  return { hue: 'rest', mark: 'leaf', sentence: roomHereLine(room, total, basis) };
}

function noteFor(
  container: Container,
  crop: CropRecord,
  planting: Planting,
  request: { readonly adding: number; readonly sharing: number },
): AddMoreNote {
  const capacity = capacityFor({ container, crop, sharing: request.sharing });
  const room = {
    fits: capacity.count,
    room: capacity.count - planting.quantity,
    total: planting.quantity + request.adding,
    adding: request.adding,
  };
  return gateNote(capacity, crop.common_name) ?? roomNote(room, capacity.basis);
}

export function addMoreForm(
  space: GardenSpace,
  garden: Garden,
  plantingId: string,
  adding: number,
): AddMoreForm | null {
  const planting = space.plantings.find((held) => held.id === plantingId);
  if (planting === undefined) return null;
  const container = space.containers.find((held) => held.id === planting.container_id);
  if (container === undefined) return null;
  const crop = garden.crops.get(planting.crop_slug);
  if (crop === undefined) return null;
  return {
    spaceId: space.id,
    plantingId,
    cropName: crop.common_name,
    spaceName: space.name,
    containerLabel: container.label,
    standing: planting.quantity,
    adding,
    note: noteFor(container, crop, planting, {
      adding,
      sharing: sharingOf(space, container.id),
    }),
  };
}
