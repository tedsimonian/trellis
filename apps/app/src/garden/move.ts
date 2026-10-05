import type { CropRecord } from '@trellis/crop-schema/pure';
import { isResting, type Container, type GardenSpace, type Planting } from '@trellis/domain';
import { containerFactsOf, containerSuitsCrop } from '@trellis/task-engine';

import {
  ITS_TASKS_FOLLOW_IT,
  MOVE_IT_AND_EVERYTHING_FOLLOWS,
  NO_OTHER_SPACE,
  NOTHING_HERE_LOOKS_RIGHT,
  NOTHING_THERE_LOOKS_RIGHT,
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

export interface MoveScreen {
  readonly question: string;
  readonly body: string;
  readonly reason: string | null;
  readonly choices: readonly MoveChoice[];
  readonly promise: string;
}

export function moveScreen(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
  plantName: string,
): MoveScreen {
  const suited = suitedBy(space, crop);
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
    promise: YOU_CAN_MOVE_IT_AGAIN,
  };
}

function suitedBy(space: GardenSpace, crop: CropRecord): readonly Container[] {
  return space.containers.filter((container) =>
    containerSuitsCrop(crop, containerFactsOf(container)),
  );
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

export interface MoveSpaceScreen {
  readonly question: string;
  readonly body: string;
  readonly reason: string | null;
  readonly choices: readonly MoveSpaceChoice[];
  readonly promise: string;
}

export function moveSpaceScreen(
  spaces: readonly GardenSpace[],
  from: GardenSpace,
  plantName: string,
): MoveSpaceScreen {
  const open = spaces.filter(
    (space) => space.id === from.id || (!isResting(space) && space.containers.length > 0),
  );
  return {
    question: whereShouldItGoLine(plantName),
    body: ITS_TASKS_FOLLOW_IT,
    reason: open.length === 1 ? NO_OTHER_SPACE : null,
    choices: open.map((space) => ({
      spaceId: space.id,
      label: spaceChoiceLabel(space.name, space.exposure),
      standing: space.id === from.id,
    })),
    promise: YOU_CAN_MOVE_IT_AGAIN,
  };
}

export function moveToScreen(space: GardenSpace, planting: Planting, crop: CropRecord): MoveScreen {
  const suited = suitedBy(space, crop);
  return {
    question: whichContainerLine(space.name),
    body: ITS_TASKS_FOLLOW_IT,
    reason: suited.length === 0 ? NOTHING_THERE_LOOKS_RIGHT : null,
    choices: offered(space, planting, suited).map((container) => ({
      containerId: container.id,
      label: container.label,
      standing: container.id === planting.container_id,
    })),
    promise: YOU_CAN_MOVE_IT_AGAIN,
  };
}
