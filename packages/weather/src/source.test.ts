import { FORECAST_HORIZON_DAYS, addDays } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { multiModelProvider } from './frost.js';
import type { ForecastRequest } from './open-meteo.js';
import { SEASON_FIXTURE_DIR, liveCoversDate, readRecording, resolveForecast } from './source.js';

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

describe('the recordings on disk', () => {
  it('reads a week recorded before wind and drying were asked for, and says so with nulls', async () => {
    // Committed on 12 August 2026, which is before the two fields existed. It
    // has to keep parsing: a schema addition that made the repository's own
    // data unreadable would be a migration disguised as a field.
    const recording = await readRecording(RECORDED_CELL, '2027-04-15');

    expect(recording).not.toBeNull();
    expect(recording?.days.every((day) => day.wind_speed_max_kmh === null)).toBe(true);
    expect(recording?.days.every((day) => day.reference_evapotranspiration_mm === null)).toBe(true);
  });

  it('reads the fresh season recording, and every day of it carries both figures', async () => {
    const season = await readRecording(RECORDED_CELL, '2027-03-01', SEASON_FIXTURE_DIR);

    expect(season).not.toBeNull();
    expect(season?.days.every((day) => typeof day.wind_speed_max_kmh === 'number')).toBe(true);
    expect(
      season?.days.every((day) => typeof day.reference_evapotranspiration_mm === 'number'),
    ).toBe(true);
  });
});
