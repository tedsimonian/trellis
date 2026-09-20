import type { TimeInvestment } from '@trellis/domain';

import type { Season } from '../model/season';
import type { AccountCity } from '../you/city';
import type { FoundPlace } from '../model/answers';

export interface CarriedAnswers {
  readonly place: FoundPlace;
  readonly timeInvestment: TimeInvestment;
}

export function carriedFrom(season: Season, city: AccountCity): CarriedAnswers | null {
  const investment = season.timeInvestment;
  if (investment === null) return null;
  return {
    place: { location: city.location, climate: city.climate },
    timeInvestment: investment,
  };
}
