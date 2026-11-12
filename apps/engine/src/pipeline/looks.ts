import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace } from '@trellis/domain';
import {
  plantingAfterLookSaidNotYet,
  stageObservedBy,
  type PhoneAnswer,
} from '@trellis/task-engine';

function byWhenSaid(left: PhoneAnswer, right: PhoneAnswer): number {
  return left.occurred_at.getTime() - right.occurred_at.getTime();
}

export function spaceAfterLooksSaidNotYet(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  answers: readonly PhoneAnswer[],
): GardenSpace {
  const looks = [...answers].sort(byWhenSaid);
  const plantings = space.plantings.map((planting) => {
    const crop = crops.get(planting.crop_slug);
    if (crop === undefined) return planting;
    return looks.reduce((carried, answer) => {
      const stageKey = stageObservedBy(answer.card.template_id);
      if (stageKey === null || answer.card.planting_id !== planting.id) return carried;
      return plantingAfterLookSaidNotYet(crop, carried, stageKey, answer.answered_on);
    }, planting);
  });
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}
