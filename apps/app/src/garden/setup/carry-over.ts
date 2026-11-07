import type { TimeInvestment } from '@trellis/domain';

import type { Season } from '../../model/season';
import type { FoundPlace } from '../../model/onboarding-answers';

export interface CarriedAnswers {
  readonly place: FoundPlace;
  readonly timeInvestment: TimeInvestment;
}

export function carriedFrom(season: Season, place: FoundPlace): CarriedAnswers | null {
  const investment = season.timeInvestment;
  if (investment === null) return null;
  return { place, timeInvestment: investment };
}
