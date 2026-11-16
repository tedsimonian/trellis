import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, Planting } from '@trellis/domain';
import {
  plantingAfterLookSaidNotYet,
  stageLookedAtBy,
  stageObservedBy,
  type PhoneAnswer,
} from '@trellis/task-engine';

function byWhenSaid(left: PhoneAnswer, right: PhoneAnswer): number {
  return left.occurred_at.getTime() - right.occurred_at.getTime();
}

function standingAnswers(answers: readonly PhoneAnswer[]): readonly PhoneAnswer[] {
  const latest = new Map<string, PhoneAnswer>();
  for (const answer of [...answers].sort(byWhenSaid)) latest.set(answer.task_key, answer);
  return [...latest.values()].sort(byWhenSaid);
}

function isSeenLater(said: PhoneAnswer, standing: readonly PhoneAnswer[]): boolean {
  const stageKey = stageLookedAtBy(said.card.template_id);
  return standing.some(
    (other) =>
      other.answer === 'done' &&
      other.card.planting_id === said.card.planting_id &&
      stageObservedBy(other.card.template_id) === stageKey &&
      other.occurred_at.getTime() > said.occurred_at.getTime(),
  );
}

function isStillNotYet(answer: PhoneAnswer, standing: readonly PhoneAnswer[]): boolean {
  return answer.answer === 'not-yet' && !isSeenLater(answer, standing);
}

function plantingAfterLooks(
  crop: CropRecord,
  planting: Planting,
  standing: readonly PhoneAnswer[],
): Planting {
  const notYets = standing.filter(
    (answer) => answer.card.planting_id === planting.id && isStillNotYet(answer, standing),
  );
  return notYets.reduce((carried, answer) => {
    const stageKey = stageLookedAtBy(answer.card.template_id);
    if (stageKey === null) return carried;
    return plantingAfterLookSaidNotYet(crop, carried, stageKey, answer.answered_on);
  }, planting);
}

export function spaceAfterLookAnswers(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  answers: readonly PhoneAnswer[],
): GardenSpace {
  const standing = standingAnswers(answers);
  const plantings = space.plantings.map((planting) => {
    const crop = crops.get(planting.crop_slug);
    return crop === undefined ? planting : plantingAfterLooks(crop, planting, standing);
  });
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}
