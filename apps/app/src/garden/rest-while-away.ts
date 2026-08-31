import { isResting, type GardenSpace } from '@trellis/domain';

import type { Away } from '../day/away';

/**
 * The one case where the product rests a garden itself rather than offering to.
 *
 * The captain asked for it on 25 August 2026: "If a user has not used the app in
 * a long time, then the AI or the system itself can pause the garden space until
 * the user comes back."
 *
 * This is deliberately not a second `offer-to-rest.ts`. That one measures
 * silence while the gardener is still opening the app, and its whole argument is
 * that the product offers and the gardener chooses, because a bed rested on
 * purpose and a bed that slipped somebody's mind look identical from in here.
 * This one measures the gardener being gone altogether, and by then there is
 * nobody to offer anything to: the product is not judging one bed against
 * another, it is refusing to go on planning a garden it has not been able to see
 * for a whole season.
 *
 * Pure, and it reads two things the app already has in hand on the morning back:
 * the answer `away.ts` gave, and the garden. Nothing here reads a clock, writes
 * anything, or derives a second reading of how long the gardener was away.
 */

/**
 * How long a gardener has to have been away before the product rests their
 * garden without asking.
 *
 * **A whole growing season**, and the figure is read rather than chosen: this is
 * `Away`'s own `season_turned`, which `seasonHasTurned` in `day/away.ts` answers
 * off the climate cell's `growing_season_days`. So the threshold is the length
 * of a season where this garden actually stands, and a Minneapolis gardener and
 * a Seville one are each measured against their own.
 *
 * Two things settle it at a season rather than anywhere shorter.
 *
 * The product already **asks** at four weeks, which is `WEEKS_OF_SILENCE` in
 * `garden/offer-to-rest.ts` and is the captain's "shortest stretch that cannot
 * be a holiday or a bad fortnight". Acting without asking has to sit past the
 * point where asking is still the right thing to do, or the two triggers argue
 * with each other over the same bed.
 *
 * And a whole season is already the boundary this product treats as the end of
 * one stretch of gardening: it is where `awayFor` stops counting days and names
 * a month, and it is where `season/trim.ts` stops carrying a plan forward. Past
 * it, every window the plan was built around has closed and the forecast behind
 * it is a year old, so there is no longer a plan to keep rather than a plan
 * somebody is neglecting.
 */
const AWAY_LONG_ENOUGH_TO_REST: Away['kind'] = 'season_turned';

/**
 * Whether this absence is the one the product acts on.
 *
 * Read off the answer `day/away.ts` already gave rather than from the record or
 * the clock, which is what stops a second reading of the same absence existing.
 * `awayFor` answers on the morning back and on no other morning, so this is true
 * once per absence and the rest happens once.
 *
 * @param away - What the day had to say about the gardener having been away.
 * @returns True where the absence has run past a whole growing season.
 */
export function absenceRestsTheGarden(away: Away | null): boolean {
  return away?.kind === AWAY_LONG_ENOUGH_TO_REST;
}

/**
 * The beds the product rests on the morning back, which is every one of them the
 * gardener was still tending.
 *
 * Every tended bed and never one at a time, which is where this parts from
 * `gardenRestOffer`. That one names one bed because the band it feeds is one
 * sentence about one bed. This writes nothing anybody reads on its own, and
 * resting three beds of four while going on planning the fourth would be the
 * product claiming to know something about the fourth that it does not: it has
 * seen exactly as much of that bed as of the others, which is nothing at all.
 *
 * **A bed the gardener already rested is left alone**, day and all. Their answer
 * stands and the product does not re-date it, which is the same guard
 * `withRestedWhileAway` keeps in the domain and `record_rest_while_away` keeps
 * in the migration, so all three agree without any of them trusting the others.
 *
 * There is deliberately **no smallest garden this reaches**, which is the one
 * refusal `restOffer` makes that is not copied. That one spares a gardener with
 * a single bed, because offering to rest their whole garden while they are still
 * using the product is the product giving up on them. A gardener who has been
 * gone a whole season is not that gardener: nothing is being given up on, the
 * plan behind that bed is a year stale either way, and the same morning asks
 * them what they came back to.
 *
 * @param away - What the day had to say about the gardener having been away.
 * @param spaces - Every space the garden holds, resting ones included.
 * @returns The beds to rest, in the garden's own order, or none.
 */
export function bedsRestedWhileAway(
  away: Away | null,
  spaces: readonly GardenSpace[],
): readonly GardenSpace[] {
  if (!absenceRestsTheGarden(away)) return [];
  return spaces.filter((space) => !isResting(space));
}
