import type * as ClimatePure from '@trellis/climate/pure';
import type { ArchiveDay } from '@trellis/climate/pure';
import type * as WeatherPure from '@trellis/weather/pure';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../day/season';

import { climateFor, forecastFor } from './season-for';

/**
 * How long onboarding may make a gardener wait.
 *
 * The two ceilings in `season-for.ts` are the only lever the app has on that
 * wait, and the shared retry policy spends each of them three times, so every
 * second either one moves is three seconds of somebody sitting in front of a
 * control that says `Finding you...`. These hold both of them to the derivation
 * in `docs/open-meteo-response-times.md`.
 *
 * Each is pinned along a chain rather than as a bare figure. The ceiling that
 * reaches the read has to be the one written down here, and the one written down
 * here has to produce the worst case the derivation states, so a later edit
 * cannot lengthen the wait without also restating what a gardener now sits
 * through.
 */

/** What the two reads were handed, captured before either one answers. */
const captured = vi.hoisted(() => ({
  archive: [] as { readonly timeoutMs: number }[],
  forecast: [] as { readonly timeoutMs: number }[],
}));

/**
 * One year of archive rows, which is the least `deriveClimateCell` accepts.
 *
 * A spring frost before midsummer and an autumn frost after it, because the
 * derivation refuses a location whose archive holds no frost in one half of the
 * year. Nothing here is a claim about a real place: the rows exist so the read
 * completes, and what the archive actually says is `packages/climate`'s subject.
 */
const ARCHIVE_DAYS: readonly ArchiveDay[] = [
  { date: '1995-04-15', temperatureMinC: -1, soilTemperatureC: 4 },
  { date: '1995-10-15', temperatureMinC: 0, soilTemperatureC: 8 },
];

vi.mock('@trellis/climate/pure', async (importOriginal) => ({
  ...(await importOriginal<typeof ClimatePure>()),
  fetchArchive: (request: { readonly timeoutMs: number }) => {
    captured.archive.push(request);
    return Promise.resolve(ARCHIVE_DAYS);
  },
}));

vi.mock('@trellis/weather/pure', async (importOriginal) => ({
  ...(await importOriginal<typeof WeatherPure>()),
  fetchForecast: (request: { readonly timeoutMs: number }) => {
    captured.forecast.push(request);
    return Promise.resolve(loadSeason().forecast);
  },
}));

/** Somewhere a garden could be. The coordinate decides nothing here. */
const PLACE = { latitude: 44.98, longitude: -93.27, timezone: 'America/Chicago' } as const;

/** The moment the caller considers now, injected the way every edge injects it. */
const AT = new Date('2027-04-15T00:00:00.000Z');

/**
 * The ceiling on one attempt at the archive read, in milliseconds.
 *
 * 20.81 s derived, rounded up to the next whole second. The slowest of nineteen
 * cold coordinates spent 15.52 s on its own work and returned 248 kB; carried
 * onto Fast 3G that is 4.05 s of setup and request, its own 15.52 s, and 1.24 s
 * of body.
 */
const ARCHIVE_CEILING_MS = 21_000;

/**
 * The ceiling on one attempt at the forecast read, in milliseconds.
 *
 * 4.23 s derived, rounded up to the next whole second. Sixteen reads landed
 * inside a 40 ms band around 1.13 s, of which the host's own share is 0.18 s and
 * the body is under one packet; carried onto Fast 3G that is 4.05 s of setup and
 * request plus 0.18 s.
 */
const FORECAST_CEILING_MS = 5_000;

/**
 * How many attempts the shared policy makes of one read.
 *
 * `packages/open-meteo/src/read.ts`, which this file may state but does not set.
 * It is here because a ceiling means nothing on its own: what a gardener waits
 * is this many of them.
 */
const ATTEMPTS_PER_READ = 3;

/** The backoff the same policy spends across those attempts, in milliseconds. */
const BACKOFF_MS = 400;

describe('the ceiling on the archive read', () => {
  it('is the derived figure, and it is the figure the read is handed', async () => {
    captured.archive.length = 0;

    await climateFor(PLACE, AT);

    expect(captured.archive).toHaveLength(1);
    expect(captured.archive[0]?.timeoutMs).toBe(ARCHIVE_CEILING_MS);
  });

  it('leaves the place question a worst case of 63.4 seconds', () => {
    expect(ARCHIVE_CEILING_MS * ATTEMPTS_PER_READ + BACKOFF_MS).toBe(63_400);
  });
});

describe('the ceiling on the forecast read', () => {
  it('is the derived figure, and it is the figure the read is handed', async () => {
    captured.forecast.length = 0;

    await forecastFor(PLACE, AT);

    expect(captured.forecast).toHaveLength(1);
    expect(captured.forecast[0]?.timeoutMs).toBe(FORECAST_CEILING_MS);
  });

  it('leaves the finish a worst case of 15.4 seconds', () => {
    expect(FORECAST_CEILING_MS * ATTEMPTS_PER_READ + BACKOFF_MS).toBe(15_400);
  });

  it('is under the archive ceiling, because a lookup is not a computation', () => {
    // The finding the two figures come from: the read that answers in 1.13 s
    // had been carrying 8.6 times its own measured worst while the read that
    // answers in 17 s carried 1.8 times its. However either one is retuned
    // later, the fast read must never be given the slower ceiling.
    expect(FORECAST_CEILING_MS).toBeLessThan(ARCHIVE_CEILING_MS);
  });
});
