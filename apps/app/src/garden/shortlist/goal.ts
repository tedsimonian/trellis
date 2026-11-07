import type { GardenSpace } from '@trellis/domain';

import { PURPOSE_ANSWERS, type PurposeAnswer } from '../../model/onboarding-answers';

import type { Ask } from '../ask';
import { PURPOSE_LABEL, WHAT_TO_GROW } from '../setup/onboarding-copy';

export function goalAnswered(space: GardenSpace): PurposeAnswer | null {
  return PURPOSE_ANSWERS.find((answer) => answer === space.purpose) ?? null;
}

export function goalAsked(space: GardenSpace): boolean {
  return space.exposure !== 'indoor';
}

export function goalScreenModel(space: GardenSpace): Ask | null {
  if (!goalAsked(space)) return null;
  return {
    title: WHAT_TO_GROW,
    body: null,
    answered: {
      kind: 'list',
      options: PURPOSE_ANSWERS.map((value) => ({ value, label: PURPOSE_LABEL[value] })),
      standing: goalAnswered(space),
    },
    note: null,
  };
}
