import type { TimeInvestment } from '@trellis/domain';

import type { Season } from '../day/season';
import type { AccountCity } from '../you/city';
import type { FoundPlace } from './answers';

/**
 * What a second space inherits from the account instead of being asked for.
 *
 * `garden-plot.html` states the split and the reason for it: "six asked, two
 * carried over... The two carried-over answers are account level because they
 * describe the gardener, and the six asked are space level because they
 * describe a place." Where the gardener lives is one gardener and one place,
 * and how much time they have is a budget across the whole garden, so "asking
 * per space would let two spaces each claim an hour a week from a gardener who
 * has one".
 *
 * The units are carried over as well, and they come from the account rather
 * than from here, because the app already holds them for every screen.
 */

/** The two answers the second flow starts holding. */
export interface CarriedAnswers {
  readonly place: FoundPlace;
  readonly timeInvestment: TimeInvestment;
}

/**
 * What the gardener's own season already answers.
 *
 * **The place is the city a new bed is planned against, not the garden's own.**
 * The captain settled it on 24 August 2026: changing the city reaches a new bed
 * and no bed that already stands, and this is the one place a new bed's own
 * place comes from. A gardener who has never changed it carries the garden's
 * place, because that is what `cityOf` answers.
 *
 * The climate is the guarded cell that city plans against, and it is
 * deliberately not guarded a second time: the guard pulls the planting window in
 * at both ends and is not idempotent.
 *
 * Null where the season names no week. That is the seeded garden and only the
 * seeded garden: it is a fixture with nobody behind it, so nobody was ever
 * asked, and a shortlist sized from a week nobody gave would be the product
 * guessing at the one answer it is told never to guess at. A gardener who has
 * come through onboarding always has one, because setting up's own time
 * question has no skip.
 *
 * @param season - The gardener's season.
 * @param city - The city a new bed is planned against.
 * @returns The two carried answers, or null.
 */
export function carriedFrom(season: Season, city: AccountCity): CarriedAnswers | null {
  const investment = season.timeInvestment;
  if (investment === null) return null;
  return {
    place: { location: city.location, climate: city.climate },
    timeInvestment: investment,
  };
}
