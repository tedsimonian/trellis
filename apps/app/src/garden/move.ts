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
  DOES_NOT_SUIT_IT,
  ITS_TASKS_FOLLOW_IT,
  ITS_TASKS_MOVE_WITH_IT,
  MOVE_IT_AND_EVERYTHING_FOLLOWS,
  NO_ROOM_THERE,
  NOTHING_HERE_LOOKS_RIGHT,
  NOTHING_THERE_LOOKS_RIGHT,
  NOTHING_THERE_SUITS_IT,
  roomForLine,
  spaceChoiceLabel,
  whereIsItStandingLine,
  whereShouldItGoLine,
  WHICH_CONTAINER,
  YOU_CAN_MOVE_IT_AGAIN,
} from './copy';

export interface MoveChoice {
  readonly containerId: string;
  readonly label: string;
  readonly standing: boolean;
  readonly available: boolean;
}

export interface MoveScreenModel {
  readonly question: string;
  readonly body: string;
  readonly reason: string | null;
  readonly choices: readonly MoveChoice[];
  readonly add: string | null;
  readonly promise: string;
}

export function moveScreenModel(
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
      available: true,
    })),
    add: null,
    promise: YOU_CAN_MOVE_IT_AGAIN,
  };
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

function holdsAll(room: number, planting: Planting): boolean {
  return room >= planting.quantity;
}

export function suitedBy(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
): readonly Container[] {
  return fittingCrop(space, crop).filter((container) =>
    holdsAll(roomIn(space, planting, crop, container), planting),
  );
}

interface Fit {
  readonly container: Container;
  readonly suits: boolean;
  readonly room: number;
  readonly takesAll: boolean;
}

function fitOf(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
  container: Container,
): Fit {
  const standing = container.id === planting.container_id;
  const suits = containerSuitsCrop(crop, containerFactsOf(container));
  const room = suits ? roomIn(space, planting, crop, container) : NO_ROOM;
  return { container, suits, room, takesAll: standing || (suits && holdsAll(room, planting)) };
}

function canChoose(fit: Fit, nothingSuited: boolean): boolean {
  return fit.takesAll || (nothingSuited && !fit.suits);
}

function roomCaption(fit: Fit): string | null {
  if (fit.takesAll) return null;
  if (!fit.suits) return DOES_NOT_SUIT_IT;
  return fit.room > NO_ROOM ? roomForLine(fit.room) : NO_ROOM_THERE;
}

function bestFitFirst(fits: readonly Fit[], nothingSuited: boolean): readonly Fit[] {
  const rank = (fit: Fit): number => Number(canChoose(fit, nothingSuited));
  return [...fits].sort(
    (a, b) => rank(b) - rank(a) || (a.takesAll || b.takesAll ? 0 : b.room - a.room),
  );
}

function nothingThereLine(fits: readonly Fit[], planting: Planting): string {
  const unsuitedElsewhere = fits.some(
    (fit) => !fit.suits && fit.container.id !== planting.container_id,
  );
  return unsuitedElsewhere ? NOTHING_THERE_SUITS_IT : NOTHING_THERE_LOOKS_RIGHT;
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

export function moveSpaceScreenModel(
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

export function moveToScreenModel(
  space: GardenSpace,
  from: GardenSpace,
  planting: Planting,
  crop: CropRecord,
  units: UnitPreferences,
): MoveScreenModel {
  const nothingSuited = suitedBy(space, planting, crop).length === 0;
  const fits = space.containers.map((container) => fitOf(space, planting, crop, container));
  return {
    question: WHICH_CONTAINER,
    body: space.exposure === from.exposure ? ITS_TASKS_MOVE_WITH_IT : ITS_TASKS_FOLLOW_IT,
    reason: nothingSuited ? nothingThereLine(fits, planting) : null,
    choices: bestFitFirst(fits, nothingSuited).map((fit) => ({
      containerId: fit.container.id,
      label: captionedLabel(space, fit.container, units, roomCaption(fit)),
      standing: fit.container.id === planting.container_id,
      available: canChoose(fit, nothingSuited),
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
