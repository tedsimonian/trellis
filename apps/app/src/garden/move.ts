import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  isResting,
  takesRoom,
  type Container,
  type GardenSpace,
  type Planting,
  type UnitPreferences,
} from '@trellis/domain';
import { capacityFor, containerFactsOf, containerSuitsCrop } from '@trellis/task-engine';

import { containerRowFor } from './containers/container-model';
import {
  ADD_A_CONTAINER,
  ADD_A_SPACE,
  CAPTION_JOINER,
  ITS_TASKS_FOLLOW_IT,
  MOVE_IT_AND_EVERYTHING_FOLLOWS,
  NO_ROOM_THERE,
  NOTHING_HERE_LOOKS_RIGHT,
  NOTHING_THERE_LOOKS_RIGHT,
  roomForLine,
  spaceChoiceLabel,
  whereIsItStandingLine,
  whereShouldItGoLine,
  whichContainerLine,
  YOU_CAN_MOVE_IT_AGAIN,
} from './copy';

export interface MoveChoice {
  readonly containerId: string;
  readonly label: string;
  readonly standing: boolean;
}

export interface MoveScreenModel {
  readonly question: string;
  readonly body: string;
  readonly reason: string | null;
  readonly choices: readonly MoveChoice[];
  readonly add: string | null;
  readonly promise: string;
}

export function moveScreen(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
  plantName: string,
): MoveScreenModel {
  const suited = fittingCrop(space, crop);
  const nothingSuits = suited.length === 0;
  return {
    question: whereIsItStandingLine(plantName),
    body: MOVE_IT_AND_EVERYTHING_FOLLOWS,
    reason: nothingSuits ? NOTHING_HERE_LOOKS_RIGHT : null,
    choices: offered(space, planting, suited).map((container) => ({
      containerId: container.id,
      label: container.label,
      standing: container.id === planting.container_id,
    })),
    add: null,
    promise: YOU_CAN_MOVE_IT_AGAIN,
  };
}

function fittingCrop(space: GardenSpace, crop: CropRecord): readonly Container[] {
  return space.containers.filter((container) =>
    containerSuitsCrop(crop, containerFactsOf(container)),
  );
}

const NO_ROOM = 0;

function roomIn(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
  container: Container,
): number {
  const others = space.plantings.filter(
    (held) => held.id !== planting.id && held.container_id === container.id && takesRoom(held),
  );
  return capacityFor({ container, crop, sharing: others.length + 1 }).count;
}

export function suitedBy(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
): readonly Container[] {
  return fittingCrop(space, crop).filter(
    (container) => roomIn(space, planting, crop, container) > NO_ROOM,
  );
}

export function countThatFits(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
  containerId: string,
): number | null {
  const container = space.containers.find((held) => held.id === containerId);
  if (container === undefined || container.id === planting.container_id) return null;
  const room = roomIn(space, planting, crop, container);
  return room > NO_ROOM && room < planting.quantity ? room : null;
}

function roomCaption(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
  container: Container,
): string | null {
  const holdsIt = containerSuitsCrop(crop, containerFactsOf(container));
  if (!holdsIt || container.id === planting.container_id) return null;
  const room = roomIn(space, planting, crop, container);
  if (room <= NO_ROOM) return NO_ROOM_THERE;
  return room < planting.quantity ? roomForLine(room) : null;
}

function offered(
  space: GardenSpace,
  planting: Planting,
  suited: readonly Container[],
): readonly Container[] {
  if (suited.length === 0) return space.containers;
  const allowed = new Set(suited.map((container) => container.id));
  return space.containers.filter(
    (container) => allowed.has(container.id) || container.id === planting.container_id,
  );
}

export interface MoveSpaceChoice {
  readonly spaceId: string;
  readonly label: string;
  readonly standing: boolean;
}

export interface MoveSpaceScreenModel {
  readonly question: string;
  readonly body: string;
  readonly choices: readonly MoveSpaceChoice[];
  readonly add: string;
  readonly promise: string;
}

export function moveSpaceScreen(
  spaces: readonly GardenSpace[],
  from: GardenSpace,
  plantName: string,
): MoveSpaceScreenModel {
  const open = openSpacesFor(spaces, from);
  return {
    question: whereShouldItGoLine(plantName),
    body: ITS_TASKS_FOLLOW_IT,
    choices: open.map((space) => ({
      spaceId: space.id,
      label: spaceChoiceLabel(space.name, space.exposure),
      standing: space.id === from.id,
    })),
    add: ADD_A_SPACE,
    promise: YOU_CAN_MOVE_IT_AGAIN,
  };
}

export function openSpacesFor(
  spaces: readonly GardenSpace[],
  from: GardenSpace,
): readonly GardenSpace[] {
  return spaces.filter(
    (space) => space.id === from.id || (!isResting(space) && space.containers.length > 0),
  );
}

export function moveToScreen(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
  units: UnitPreferences,
): MoveScreenModel {
  const suited = suitedBy(space, planting, crop);
  return {
    question: whichContainerLine(space.name),
    body: ITS_TASKS_FOLLOW_IT,
    reason: suited.length === 0 ? NOTHING_THERE_LOOKS_RIGHT : null,
    choices: offered(space, planting, suited).map((container) => ({
      containerId: container.id,
      label: captionedLabel(space, container, units, roomCaption(space, planting, crop, container)),
      standing: container.id === planting.container_id,
    })),
    add: ADD_A_CONTAINER,
    promise: YOU_CAN_MOVE_IT_AGAIN,
  };
}

function captionedLabel(
  space: GardenSpace,
  container: Container,
  units: UnitPreferences,
  room: string | null,
): string {
  const row = containerRowFor(space, container.id, units);
  const parts = row === null ? [container.label] : [row.label, row.caption];
  return (room === null ? parts : [...parts, room]).join(CAPTION_JOINER);
}
