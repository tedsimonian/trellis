import { describe, expect, it } from 'vitest';

import { FORECAST_REFRESH_INTERVAL_MS, forecastIsWorthFetching } from './refresh';

/**
 * When a stored forecast is old enough to be worth a request.
 *
 * The rule the two triggers ask, rather than the triggers themselves: those are
 * the clock's, and `use-forecast-refresh.test.tsx` proves them against the real
 * platform. What is proved here is that a gardener who leaves the app and comes
 * back three times in a morning costs the free service one request rather than
 * three, and that a forecast which cannot say how old it is is treated as old.
 */

/** An instant to measure ages against. Any one will do; the arithmetic is relative. */
const NOW = new Date('2026-08-14T09:00:00.000Z');

/**
 * A forecast issued a given number of milliseconds before `NOW`.
 *
 * @param ageMs - How long ago it was retrieved.
 * @returns The instant, as a forecast records it.
 */
function issuedAgo(ageMs: number): string {
  return new Date(NOW.getTime() - ageMs).toISOString();
}

describe('a stored forecast', () => {
  it('is worth fetching again once the interval has passed', () => {
    expect(
      forecastIsWorthFetching({ issuedAt: issuedAgo(FORECAST_REFRESH_INTERVAL_MS), at: NOW }),
    ).toBe(true);
  });

  it('is worth fetching again long after it', () => {
    const aWeek = 7 * 24 * 60 * 60 * 1000;
    expect(forecastIsWorthFetching({ issuedAt: issuedAgo(aWeek), at: NOW })).toBe(true);
  });

  it('is left alone a moment before the interval is up', () => {
    expect(
      forecastIsWorthFetching({ issuedAt: issuedAgo(FORECAST_REFRESH_INTERVAL_MS - 1), at: NOW }),
    ).toBe(false);
  });

  it('is left alone when it was just retrieved', () => {
    expect(forecastIsWorthFetching({ issuedAt: NOW.toISOString(), at: NOW })).toBe(false);
  });

  it('is fetched when it cannot say when it was retrieved', () => {
    // A stored value that cannot say how old it is cannot be argued to be
    // fresh, and one request costs less than a plan built on weather of
    // unknown age.
    expect(forecastIsWorthFetching({ issuedAt: 'not a date', at: NOW })).toBe(true);
  });
});
