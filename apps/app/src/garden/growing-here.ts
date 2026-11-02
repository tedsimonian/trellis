import type { GardenSpace } from '@trellis/domain';

import { hasEnded, type PlantGroup } from './group';
import { containerNameUnder } from './naming';
import type { PlantRow } from './screen';

export function growingHere(
  space: GardenSpace,
  groups: readonly PlantGroup[],
): readonly PlantRow[] {
  return groups.map((group) => ({
    plantingId: group.plantingId,
    look: group.look,
    label: group.label,
    count: group.shownCount,
    where: containerNameUnder(space, group.containerId),
    bar: group.bar,
    need: null,
    ready: null,
    ended: hasEnded(group),
  }));
}
