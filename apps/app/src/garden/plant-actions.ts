import type { PlantingStatus } from '@trellis/domain';

import type { PlantEnding } from '../model/what-goes';

const ENDED: ReadonlySet<PlantingStatus> = new Set(['harvested', 'failed', 'removed']);

export type PlantAction = PlantEnding | 'bring-back' | 'count' | 'stage' | 'move' | 'remove';

export function plantActionsFor(
  status: PlantingStatus,
  stagesToPick: number,
): readonly PlantAction[] {
  if (status === 'planned') return ['count', 'move', 'remove'];
  if (ENDED.has(status)) return ['remove'];
  if (status !== 'active') return [];
  const stage: readonly PlantAction[] = stagesToPick > 0 ? ['stage'] : [];
  return ['count', ...stage, 'move', 'died', 'pulled-out', 'finished', 'remove'];
}

export function isEnding(action: PlantAction): action is PlantEnding {
  return action === 'died' || action === 'pulled-out' || action === 'finished';
}
