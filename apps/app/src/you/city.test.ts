import { TIME_INVESTMENT_BY_WEEKLY_BAND } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { carriedFrom } from '../onboarding/carry-over';
import { accountCityFrom, cityOf, type AccountCity } from './city';

/**
 * The city a new bed is planned against, and the one thing changing it may not
 * do.
 *
 * `screens-your-city.html` states the captain's decision of 24 August 2026:
 * changing the city affects new garden spaces only. Every bed that already
 * stands keeps the city it was created with, and no planned season is
 * re-derived. That is what makes the promise setting up prints keepable, so it
 * is the claim this file exists to hold.
 */

/** A city somewhere else entirely, which is what a gardener who moved chooses. */
const PORTLAND: AccountCity = {
  location: {
    ...loadSeason().spaces[0].location,
    label: 'Portland, OR',
    latitude: 45.52,
    longitude: -122.68,
  },
  climate: { ...loadSeason().climate, cell_key: '45.5_-122.7', hardiness_zone: '9a' },
  climateWarning: null,
};

describe('the city a new bed is planned against', () => {
  it('is the one the garden is in, where the gardener has never changed it', () => {
    const season = loadSeason();
    const city = cityOf(season, null);

    // A gardener who has answered nothing still has a city on every screen that
    // states one, which is what makes this a fallback rather than a gap.
    expect(city.location).toBe(season.spaces[0].location);
    expect(city.climate).toBe(season.climate);
    expect(city.climateWarning).toBe(season.climateWarning);
  });

  it('is the one they changed to, from the moment they change it', () => {
    expect(cityOf(loadSeason(), PORTLAND)).toBe(PORTLAND);
  });
});

describe('what changing the city leaves alone', () => {
  it('moves nothing in a garden that is already planted', () => {
    const season = loadSeason();
    const before = JSON.stringify(season);

    // The whole of what a change is: one answer read beside the season, and
    // never a season built again. There is no re-derivation to assert the
    // absence of, because there is nothing here that could plan one.
    const city = cityOf(season, PORTLAND);

    expect(JSON.stringify(season)).toBe(before);
    expect(season.spaces[0].location).not.toBe(city.location);
    expect(season.spaces.every((space) => space.location.label !== PORTLAND.location.label)).toBe(
      true,
    );
    expect(season.climate).not.toBe(city.climate);

    // The plants and the plan they were planned into, still exactly as they
    // were, which is the acceptance the captain's decision turns on.
    expect(season.spaces[0].plantings.length).toBeGreaterThan(0);
    expect(season.days.length).toBeGreaterThan(0);
  });

  it('reaches the next bed and only the next bed', () => {
    const season = {
      ...loadSeason(),
      timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
    } as const;

    // The one thing a change does reach: the place a bed described after it is
    // built from. Every bed already in the season keeps its own.
    expect(carriedFrom(season, cityOf(season, PORTLAND))?.place.location).toBe(PORTLAND.location);
    expect(carriedFrom(season, cityOf(season, PORTLAND))?.place.climate).toBe(PORTLAND.climate);
    expect(season.spaces[0].location.label).not.toBe(PORTLAND.location.label);
  });
});

describe('what the device is allowed to hold', () => {
  it('reads back what it stored', () => {
    expect(accountCityFrom(JSON.parse(JSON.stringify(PORTLAND)))).toStrictEqual(PORTLAND);
  });

  it('refuses anything a build that is not this one wrote', () => {
    expect(accountCityFrom(null)).toBeNull();
    expect(accountCityFrom({ location: PORTLAND.location })).toBeNull();
    expect(accountCityFrom({ ...PORTLAND, somethingElse: true })).toBeNull();
  });
});
