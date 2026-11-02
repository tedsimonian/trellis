import type { Removal } from '../model/what-goes';

export interface StackRoute {
  readonly name: string;
  readonly params?: object | undefined;
}

function paramOf(route: StackRoute, key: string): unknown {
  return (route.params as Record<string, unknown> | undefined)?.[key];
}

function namesTheRemoved(route: StackRoute, removal: Removal): boolean {
  switch (removal.kind) {
    case 'account':
      return false;
    case 'space':
      return paramOf(route, 'spaceId') === removal.spaceId;
    case 'container':
      return paramOf(route, 'containerId') === removal.containerId;
    case 'planting':
      return paramOf(route, 'plantingId') === removal.plantingId;
  }
}

export function screensToPop(routes: readonly StackRoute[], removal: Removal): number {
  let count = 0;
  for (let index = routes.length - 1; index >= 0; index -= 1) {
    const route = routes[index];
    if (route === undefined || !namesTheRemoved(route, removal)) break;
    count += 1;
  }
  return count;
}
