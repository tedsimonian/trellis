import type { GardenSpace, GrowLight } from '@trellis/domain';

import { growLightFrom, type OnboardingAnswers } from '../../model/onboarding-answers';

export interface IndoorLight {
  readonly growLight: GrowLight;
}

export function indoorLightAnswered(answers: OnboardingAnswers): IndoorLight | undefined {
  const { exposure, growLight } = answers;
  if (exposure !== 'indoor' || growLight === null) return undefined;
  return { growLight: growLightFrom(growLight) };
}

export function indoorLightOf(space: GardenSpace): IndoorLight | undefined {
  if (space.exposure !== 'indoor') return undefined;
  return { growLight: space.grow_light };
}
