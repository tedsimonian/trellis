import { TIME_INVESTMENT_BY_WEEKLY_BAND, type TimeInvestment } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { cityOf } from '../you/city';
import { carriedFrom } from './carry-over';

/**
 * The two answers a second space inherits instead of being asked for.
 *
 * "Six asked, two carried over." Both claims here are about not asking twice:
 * where the gardener lives comes off the city their account holds, and the week
 * off the garden they already have.
 */

/**
 * A week, so the season under test is one a gardener came through onboarding with.
 *
 * A band's own investment rather than three parts written out here, so the
 * season below holds exactly what setting up's own sheet would have written.
 */
const ANSWERED_WEEK: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes;

describe('what a second space inherits from the account', () => {
  it('carries the place and the week off the garden that already exists', () => {
    const season = { ...loadSeason(), timeInvestment: ANSWERED_WEEK } as const;
    const carried = carriedFrom(season, cityOf(season, null));

    expect(carried?.timeInvestment).toBe(ANSWERED_WEEK);
    expect(carried?.place.location).toBe(season.spaces[0].location);
  });

  it('carries the city the gardener changed to, and not the one their garden is in', () => {
    const season = { ...loadSeason(), timeInvestment: ANSWERED_WEEK } as const;
    const moved = {
      location: { ...season.spaces[0].location, label: 'Portland' },
      climate: { ...season.climate, cell_key: '45.5,-122.7' },
      climateWarning: null,
    };
    const carried = carriedFrom(season, moved);

    expect(carried?.place.location.label).toBe('Portland');
    expect(carried?.place.climate).toBe(moved.climate);
  });

  it('takes the cell the season was planned against rather than deriving a new one', () => {
    const season = { ...loadSeason(), timeInvestment: ANSWERED_WEEK } as const;

    // The same object, which is the point. The terrain guard has already had its
    // say about this cell, and it is not idempotent: guarding it again would
    // pull the planting window in at both ends a second time.
    expect(carriedFrom(season, cityOf(season, null))?.place.climate).toBe(season.climate);
  });

  it('carries nothing from a garden nobody was ever asked about', () => {
    // The seeded garden and only the seeded garden. It is a fixture with nobody
    // behind it, so there is no band to inherit, and a shortlist sized from a
    // band nobody gave would be the product guessing.
    expect(loadSeason().timeInvestment).toBeNull();
    expect(carriedFrom(loadSeason(), cityOf(loadSeason(), null))).toBeNull();
  });
});
