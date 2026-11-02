import { type GardenSpace, wasRestedWhileAway } from '@trellis/domain';

import type { ComingBack } from '../../model/coming-back';

export function comingBackQuestion(spaces: readonly GardenSpace[]): ComingBack | null {
  for (const space of spaces) {
    const since = space.resting_since;
    if (since === undefined || !wasRestedWhileAway(space)) continue;
    return { spaceId: space.id, spaceName: space.name, since };
  }
  return null;
}
