import type { PlantingStatus } from '@trellis/domain';

import type { PlantEnding } from '../model/what-goes';

export type PlantAction = PlantEnding | 'count' | 'stage' | 'move' | 'remove';

export function plantActionsFor(
  status: PlantingStatus,
  stagesToPick: number,
): readonly PlantAction[] {
  if (status === 'planned') return ['count', 'move', 'remove'];
  if (status !== 'active') return [];
  const stage: readonly PlantAction[] = stagesToPick > 0 ? ['stage'] : [];
  return ['count', ...stage, 'move', 'died', 'pulled-out', 'finished'];
}
