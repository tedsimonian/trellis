import { THIS_ONE_STAYS } from './onboarding-copy';
import type { OnboardingRoute } from '../model/steps';

const ASKS_A_FIXED_QUESTION: readonly OnboardingRoute[] = ['Live', 'Town', 'Grow'];

export function fixedQuestionLine(route: OnboardingRoute): string | null {
  return ASKS_A_FIXED_QUESTION.includes(route) ? THIS_ONE_STAYS : null;
}
