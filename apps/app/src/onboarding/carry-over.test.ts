import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { carriedFrom } from './carry-over';

/**
 * The two answers a second space inherits instead of being asked for.
 *
 * "Six asked, two carried over." Both claims here are about not asking twice:
 * where the gardener lives comes off the garden they already have, and so does
 * the week they said they had.
 */

/** A band, so the season under test is one a gardener came through onboarding with. */
const ANSWERED_BAND = 'thirty_minutes';

describe('what a second space inherits from the account', () => {
  it('carries the place and the week off the garden that already exists', () => {
    const season = { ...loadSeason(), timeBudget: ANSWERED_BAND } as const;
    const carried = carriedFrom(season);

    expect(carried?.timeBudget).toBe(ANSWERED_BAND);
    expect(carried?.place.location).toBe(season.spaces[0].location);
  });

  it('takes the cell the season was planned against rather than deriving a new one', () => {
    const season = { ...loadSeason(), timeBudget: ANSWERED_BAND } as const;

    // The same object, which is the point. The terrain guard has already had its
    // say about this cell, and it is not idempotent: guarding it again would
    // pull the planting window in at both ends a second time.
    expect(carriedFrom(season)?.place.climate).toBe(season.climate);
  });

  it('carries nothing from a garden nobody was ever asked about', () => {
    // The seeded garden and only the seeded garden. It is a fixture with nobody
    // behind it, so there is no band to inherit, and a shortlist sized from a
    // band nobody gave would be the product guessing.
    expect(loadSeason().timeBudget).toBeNull();
    expect(carriedFrom(loadSeason())).toBeNull();
  });
});
