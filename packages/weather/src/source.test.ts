import { FORECAST_HORIZON_DAYS, addDays } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { multiModelProvider } from './frost.js';
import type { ForecastRequest } from './open-meteo.js';
import { liveCoversDate, resolveForecast } from './source.js';

/** The one committed recording, which is the real ERA5 week of 2024-04-15 relabelled. */
const RECORDED_CELL = '44.98,-93.26';
const RECORDED_DATE = new Date('2027-04-15T00:00:00Z');

/**
 * A clock far from the recording, so `auto` can never reach for a live forecast.
 *
 * Every case here must resolve without touching the network, and the only thing
 * that guarantees that is a requested date the live horizon cannot cover.
 */
const TODAY = new Date('2026-08-07T00:00:00Z');

/** A request that would work against the live API, but is never allowed to reach it here. */
function request(cellKey: string = RECORDED_CELL): ForecastRequest {
  return {
    host: 'https://api.open-meteo.com',
    latitude: 44.98,
    longitude: -93.26,
    timezone: 'America/Chicago',
    cellKey,
    timeoutMs: 1,
    provider: multiModelProvider,
  };
}

describe('the live horizon', () => {
  it('covers today and the six days after it, and nothing else', () => {
    expect(liveCoversDate(TODAY, TODAY)).toBe(true);
    expect(liveCoversDate(TODAY, addDays(TODAY, FORECAST_HORIZON_DAYS - 1))).toBe(true);
    expect(liveCoversDate(TODAY, addDays(TODAY, FORECAST_HORIZON_DAYS))).toBe(false);
    expect(liveCoversDate(TODAY, addDays(TODAY, -1))).toBe(false);
  });
});

describe('the weather resolver', () => {
  it('serves a recording for a date outside the live horizon, and labels it as one', async () => {
    const { forecast, resolved } = await resolveForecast(request(), {
      source: 'auto',
      today: TODAY,
      requested: RECORDED_DATE,
    });

    expect(resolved).toBe('fixture');
    expect(forecast.days[0]?.date).toBe('2027-04-15');
  });

  it('serves the same recording for a day inside its window, not only the first day', async () => {
    const { forecast, resolved } = await resolveForecast(request(), {
      source: 'auto',
      today: TODAY,
      requested: addDays(RECORDED_DATE, 3),
    });

    expect(resolved).toBe('fixture');
    expect(forecast.days.some((day) => day.date === '2027-04-18')).toBe(true);
  });

  it('refuses to invent weather, and says how to record what is missing', async () => {
    await expect(
      resolveForecast(request('12.34,56.78'), {
        source: 'fixture',
        today: TODAY,
        requested: RECORDED_DATE,
      }),
    ).rejects.toThrow(/pnpm weather:record/);
  });
});
