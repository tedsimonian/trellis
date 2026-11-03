import type { GardenSpace } from '@trellis/domain';

import type { Removal } from '../model/what-goes';

export interface StackRoute {
  readonly name: string;
  readonly params?: object | undefined;
}

export interface Landing {
  readonly removal: Removal;
  readonly plantingsGone: ReadonlySet<string>;
}

function paramOf(route: StackRoute, key: string): unknown {
  return (route.params as Record<string, unknown> | undefined)?.[key];
}

const PLANT_ROUTES: ReadonlySet<string> = new Set(['Plant', 'ChangeCount', 'Stage', 'MovePlant']);

function plantingIdOf(route: StackRoute): unknown {
  return PLANT_ROUTES.has(route.name) ? paramOf(route, 'plantingId') : undefined;
}

export function landingFor(spaces: readonly GardenSpace[], removal: Removal): Landing {
  const plantingsGone = new Set<string>();
  if (removal.kind === 'container') {
    for (const space of spaces) {
      for (const planting of space.plantings) {
        if (planting.container_id === removal.containerId) plantingsGone.add(planting.id);
      }
    }
  }
  return { removal, plantingsGone };
}

function namesTheRemoved(route: StackRoute, { removal, plantingsGone }: Landing): boolean {
  switch (removal.kind) {
    case 'account':
      return false;
    case 'space':
      return paramOf(route, 'spaceId') === removal.spaceId;
    case 'container': {
      const plantingId = plantingIdOf(route);
      return (
        paramOf(route, 'containerId') === removal.containerId ||
        (typeof plantingId === 'string' && plantingsGone.has(plantingId))
      );
    }
    case 'planting':
      return plantingIdOf(route) === removal.plantingId;
  }
}

export function screensToPop(routes: readonly StackRoute[], landing: Landing): number {
  let count = 0;
  for (let index = routes.length - 1; index >= 0; index -= 1) {
    const route = routes[index];
    if (route === undefined || !namesTheRemoved(route, landing)) break;
    count += 1;
  }
  return count;
}
