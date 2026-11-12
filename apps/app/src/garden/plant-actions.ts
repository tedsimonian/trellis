import { hasEnded, type PlantingStatus } from '@trellis/domain';

import type { PlantEnding } from '../model/what-goes';

export type PlantAction =
  PlantEnding | 'bring-back' | 'add-again' | 'count' | 'stage' | 'move' | 'remove';

export function plantActionsFor(
  status: PlantingStatus,
  stagesToPick: number,
): readonly PlantAction[] {
  if (status === 'planned') return ['count', 'move', 'remove'];
  if (hasEnded(status)) return ['remove'];
  if (status !== 'active') return [];
  const stage: readonly PlantAction[] = stagesToPick > 0 ? ['stage'] : [];
  return ['count', ...stage, 'move', 'died', 'pulled-out', 'finished', 'remove'];
}

export function isEnding(action: PlantAction): action is PlantEnding {
  return action === 'died' || action === 'pulled-out' || action === 'finished';
}
