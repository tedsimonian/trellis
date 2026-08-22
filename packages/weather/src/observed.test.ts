import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fetchObserved,
  replayNoteFor,
  toObservedDays,
  type DailyBlock,
  type ObservedRequest,
} from './observed.js';

/**
 * Two days of ERA5-Land, with ERA5 standing in for the precipitation the
 * finer model does not publish. That split is the whole reason the mapper
 * takes the first model that answered rather than one fixed series.
 */
function daily(overrides: Partial<DailyBlock> = {}): DailyBlock {
  return {
    time: ['2024-04-15', '2024-04-16'],
    temperature_2m_min_era5_land: [6.4, -1.2],
    temperature_2m_max_era5_land: [17.9, 5.1],
    soil_temperature_0_to_7cm_mean_era5_land: [10.8, 6.2],
    precipitation_sum_era5: [0.4, 1.8],
    // ERA5-Land publishes neither of these through this API, measured against
    // the live archive on 18 August 2026, so both series come back null on the
    // finer model and ERA5 answers them.
    wind_speed_10m_max_era5_land: [null, null],
    wind_speed_10m_max_era5: [9.4, 31.2],
    et0_fao_evapotranspiration_era5_land: [null, null],
    et0_fao_evapotranspiration_era5: [1.83, 0.44],
    ...overrides,
  };
}

const TIME = ['2024-04-15', '2024-04-16'];

describe('the archive mapper', () => {
  it('reads each variable from the first model that published it', () => {
    const days = toObservedDays(daily(), TIME, null);

    expect(days).toHaveLength(2);
    expect(days[0]?.temperature_min_c).toBe(6.4);
    expect(days[0]?.precipitation_mm).toBe(0.4);
    expect(days[0]?.soil_temperature_c).toBe(10.8);
  });

  it('reports a reanalysis frost as certain, because it is a reading and not a forecast', () => {
    const days = toObservedDays(daily(), TIME, null);

    expect(days[0]?.frost_probability).toBe(0);
    expect(days[1]?.frost_probability).toBe(1);
    expect(days[1]?.frost_band).toBe('high');
    expect(days[1]?.frost_probability_resolution).toBe('observed');
    expect(days[1]?.frost_member_count).toBe(1);
  });

  it('takes the wind and the drying from ERA5, which is the model that publishes them', () => {
    const days = toObservedDays(daily(), TIME, null);

    expect(days[0]?.wind_speed_max_kmh).toBe(9.4);
    expect(days[1]?.wind_speed_max_kmh).toBe(31.2);
    expect(days[0]?.reference_evapotranspiration_mm).toBe(1.83);
  });

  it('reports null for both rather than zero when no model published them', () => {
    // Which is every recording taken before they were asked for. A wind of zero
    // is a still day and a drying of zero is a day that took no water at all,
    // and neither is a thing the archive said.
    const days = toObservedDays(
      daily({
        wind_speed_10m_max_era5: [null, null],
        et0_fao_evapotranspiration_era5: [null, null],
      }),
      TIME,
      null,
    );

    expect(days[0]?.wind_speed_max_kmh).toBeNull();
    expect(days[0]?.reference_evapotranspiration_mm).toBeNull();
  });

  it('never states a chance of rain, because an archive records what fell', () => {
    expect(toObservedDays(daily(), TIME, null)[0]?.precipitation_probability).toBeNull();
  });

  it('relabels the dates onto the replay year and leaves the numbers alone', () => {
    const days = toObservedDays(daily(), TIME, new Date('2027-04-15T00:00:00Z'));

    expect(days.map((day) => day.date)).toStrictEqual(['2027-04-15', '2027-04-16']);
    expect(days[1]?.temperature_min_c).toBe(-1.2);
  });

  it('drops a day no model gave a complete reading for', () => {
    const days = toObservedDays(daily({ precipitation_sum_era5: [0.4, null] }), TIME, null);

    expect(days.map((day) => day.date)).toStrictEqual(['2024-04-15']);
  });
});

describe('the replay note', () => {
  it('says nothing when nothing was relabelled', () => {
    expect(replayNoteFor(undefined)).toBe('');
  });

  it('says the dates moved and the numbers did not, so a replay cannot read as a forecast', () => {
    const note = replayNoteFor('2027-04-15');

    expect(note).toContain('Replayed as 2027-04-15');
    expect(note).toContain('what the weather did, not what it will do');
  });
});

/**
 * What the recording does when the archive blinks.
 *
 * `pnpm weather:record` reads the same free host onboarding derives a climate
 * cell from, and the walkthrough of 17 August 2026 watched that host accept TLS
 * connections and answer nothing at all for about two minutes. The recording had
 * no retry then and was lost. It shares `readOpenMeteo` now, so these tests are
 * the weather half of `packages/climate/src/archive.test.ts`: take the shared
 * read back out and the first two fail.
 */

/** One request for two days, small enough to read. */
const RECORDING: ObservedRequest = {
  host: 'https://archive-api.example',
  latitude: 44.98,
  longitude: -93.26,
  timezone: 'America/Chicago',
  cellKey: '44.98_-93.26',
  timeoutMs: 1_000,
  startDate: '2024-04-15',
  days: 2,
};

/** When the recording was taken, injected rather than read off the clock. */
const RETRIEVED_AT = new Date('2026-08-18T00:00:00Z');

/** What the archive answers with, once it answers. */
const ANSWER = {
  latitude: 44.98,
  longitude: -93.26,
  timezone: 'America/Chicago',
  daily: daily(),
};

/** What one attempt gets: a response, or a throw standing for a request that never completed. */
type Outcome = () => Response;

/** A body the archive would answer with. */
function answered(): Response {
  return new Response(JSON.stringify(ANSWER), { status: 200 });
}

/** An empty 200, which is what a host that returns nothing at all sends. */
function nothingAtAll(): Response {
  return new Response('', { status: 200 });
}

/**
 * Puts a `fetch` in place that plays one outcome per attempt.
 *
 * The last outcome repeats, so a test that scripts one failure is scripting a
 * host that stays down. Each outcome is built afresh because a `Response` body
 * can only be read once.
 *
 * @param outcomes - What each attempt gets, in order.
 * @returns The spy, so a test can count the attempts.
 */
function scriptedFetch(outcomes: readonly Outcome[]): ReturnType<typeof vi.fn<() => Response>> {
  let attempt = 0;
  const fake = vi.fn<() => Response>(() => {
    const outcome = outcomes[Math.min(attempt, outcomes.length - 1)];
    attempt += 1;
    if (outcome === undefined) throw new Error('The test scripted no outcomes.');
    return outcome();
  });
  vi.stubGlobal('fetch', fake);
  return fake;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the recording read', () => {
  it('asks again when the host blinks, so the recording still lands', async () => {
    const fake = scriptedFetch([nothingAtAll, answered]);

    const forecast = await fetchObserved(RECORDING, RETRIEVED_AT);

    expect(fake).toHaveBeenCalledTimes(2);
    expect(forecast.days).toHaveLength(2);
    expect(forecast.days[0]?.date).toBe('2024-04-15');
    expect(forecast.days[0]?.temperature_min_c).toBe(6.4);
  });

  it('gives up after three attempts, so a host that stays dark is a failure and not a hang', async () => {
    const fake = scriptedFetch([nothingAtAll]);

    await expect(fetchObserved(RECORDING, RETRIEVED_AT)).rejects.toThrow(/in 3 attempts/);

    expect(fake).toHaveBeenCalledTimes(3);
  });
});
