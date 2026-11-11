import { addMoreForm, type AddMoreNote } from './add-more';
import { howManyOfLine } from './copy';
import type { Garden } from './garden';
import type { GardenSpace } from '@trellis/domain';

export interface ChangeCountForm {
  readonly spaceName: string;
  readonly containerLabel: string;
  readonly cropName: string;
  readonly question: string;
  readonly standing: number;
  readonly total: number;
  readonly note: AddMoreNote | null;
}

function noteFor(
  space: GardenSpace,
  garden: Garden,
  plantingId: string,
  more: number,
): AddMoreNote | null {
  if (more <= 0) return null;
  return addMoreForm(space, garden, plantingId, more)?.note ?? null;
}

export function changeCountForm(
  space: GardenSpace,
  garden: Garden,
  plantingId: string,
  total: number | null,
): ChangeCountForm | null {
  const opened = addMoreForm(space, garden, plantingId, 0);
  if (opened === null) return null;
  const now = total ?? opened.standing;
  return {
    spaceName: opened.spaceName,
    containerLabel: opened.containerLabel,
    cropName: opened.cropName,
    question: howManyOfLine(opened.cropName),
    standing: opened.standing,
    total: now,
    note: noteFor(space, garden, plantingId, now - opened.standing),
  };
}
