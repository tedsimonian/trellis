import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Container, GardenSpace, Planting } from '@trellis/domain';
import { containerFactsOf, containerSuitsCrop } from '@trellis/task-engine';

import {
  MOVE_IT_AND_EVERYTHING_FOLLOWS,
  NOTHING_HERE_LOOKS_RIGHT,
  whereIsItStandingLine,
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
  const suited = space.containers.filter((container) =>
    containerSuitsCrop(crop, containerFactsOf(container)),
  );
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
