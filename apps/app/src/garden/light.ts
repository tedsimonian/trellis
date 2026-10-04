import type { GardenSpace, GrowLight } from '@trellis/domain';

import {
  bearingFromDegrees,
  growLightFrom,
  type OnboardingAnswers,
  type WindowAnswer,
} from '../model/answers';

export interface IndoorLight {
  readonly growLight: GrowLight;
  readonly window: WindowAnswer;
}

export function indoorLightAnswered(answers: OnboardingAnswers): IndoorLight | undefined {
  const { exposure, window, growLight } = answers;
  if (exposure !== 'indoor' || window === null || growLight === null) return undefined;
  return { growLight: growLightFrom(growLight, window), window };
}

export function indoorLightOf(space: GardenSpace): IndoorLight | undefined {
  if (space.exposure !== 'indoor') return undefined;
  if (space.has_window === false) return { growLight: space.grow_light, window: 'no_window' };
  const bearing = bearingFromDegrees(space.aspect_degrees);
  return { growLight: space.grow_light, window: bearing ?? 'not_sure' };
}
