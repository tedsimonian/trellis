import type { GardenSpace } from '@trellis/domain';

import type { AddMoreNote } from './add-more';
import type { PickedCount } from './add-planting';
import { howManyOfLine, moreThanFitsLine } from './copy';

export interface CountForm {
  readonly question: string;
  readonly spaceName: string;
  readonly containerLabel: string;
  readonly cropName: string;
  readonly total: number;
  readonly note: AddMoreNote | null;
}

function noteFor(pick: PickedCount, total: number): AddMoreNote | null {
  const { room } = pick;
  if (room === null || total <= room.count) return null;
  return { hue: 'due', mark: 'alert', sentence: moreThanFitsLine(room.count, room.basis) };
}

export function countFormFor(
  space: GardenSpace,
  pick: PickedCount,
  said: number | undefined,
): CountForm {
  const total = said ?? pick.suggested;
  return {
    question: howManyOfLine(pick.crop.common_name),
    spaceName: space.name,
    containerLabel: pick.container.label,
    cropName: pick.crop.common_name,
    total,
    note: noteFor(pick, total),
  };
}
