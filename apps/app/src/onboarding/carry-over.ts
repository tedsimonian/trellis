import type { WeeklyTimeBudget } from '@trellis/domain';

import type { Season } from '../day/season';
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
  readonly timeBudget: WeeklyTimeBudget;
}

/**
 * What the gardener's own season already answers.
 *
 * The climate is the cell the season was planned against, which the terrain
 * guard has already had its say about. That is what every screen of the flow
 * reads it for, and it is deliberately not guarded a second time: the guard
 * pulls the planting window in at both ends and is not idempotent.
 *
 * Null where the season names no week. That is the seeded garden and only the
 * seeded garden: it is a fixture with nobody behind it, so nobody was ever
 * asked, and a shortlist sized from a band nobody gave would be the product
 * guessing at the one answer it is told never to guess at. A gardener who has
 * come through onboarding always has a band, because step 6 has no skip.
 *
 * @param season - The gardener's season.
 * @returns The two carried answers, or null.
 */
export function carriedFrom(season: Season): CarriedAnswers | null {
  if (season.timeBudget === null) return null;
  return {
    // The first space, because where a garden is is an account fact and every
    // space in it carries the same one. `you/place.ts` reads it the same way.
    place: { location: season.spaces[0].location, climate: season.climate },
    timeBudget: season.timeBudget,
  };
}
