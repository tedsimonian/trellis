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
      const plantingId = paramOf(route, 'plantingId');
      return (
        paramOf(route, 'containerId') === removal.containerId ||
        (typeof plantingId === 'string' && plantingsGone.has(plantingId))
      );
    }
    case 'planting':
      return paramOf(route, 'plantingId') === removal.plantingId;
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
