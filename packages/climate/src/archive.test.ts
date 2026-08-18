import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchArchive, type ArchiveRequest } from './archive.js';

/**
 * What the archive read does when the service blinks.
 *
 * The walkthrough of 17 August 2026 watched `archive-api.open-meteo.com` accept
 * TLS connections and return nothing at all, for every coordinate, for about two
 * minutes. Onboarding derives a gardener's climate cell through this one
 * function, so a blink inside that window ended the flow in the ruled failure
 * card. These tests are what hold the retry in place: take `readOpenMeteo` back
 * out of `fetchArchive` and the first three fail.
 */

/** One request, small enough to read and short enough not to slow the suite. */
const REQUEST: ArchiveRequest = {
  host: 'https://archive-api.example',
  latitude: 37.566,
  longitude: 126.978,
  timezone: 'Asia/Seoul',
  startDate: '1995-01-01',
  endDate: '1995-01-02',
  timeoutMs: 1_000,
};

/** The two days the archive answers with, once it answers. */
const ANSWER = {
  daily: {
    time: ['1995-01-01', '1995-01-02'],
    temperature_2m_min: [-3.1, null],
    soil_temperature_0_to_7cm_mean: [1.4, 1.6],
  },
};

/** The one day of that answer that survives, with the null minimum dropped. */
const FIRST_DAY = { date: '1995-01-01', temperatureMinC: -3.1, soilTemperatureC: 1.4 };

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

/** A status, with no body worth reading. */
function status(code: number): Outcome {
  return () => new Response('', { status: code });
}

/** A request that never completed, which is a dropped connection or the timeout firing. */
function neverCompleted(): Response {
  throw new Error('The operation was aborted due to timeout');
}

/**
 * Puts a `fetch` in place that plays one outcome per attempt.
 *
 * The last outcome repeats, so a test that scripts one failure is scripting a
 * host that stays down. Each outcome is built afresh because a `Response` body
 * can only be read once.
 *
 * @param outcomes - What each attempt gets, in order.
 * @returns The spy, so a test can count the attempts and read what each was asked with.
 */
function scriptedFetch(
  outcomes: readonly Outcome[],
): ReturnType<typeof vi.fn<(url: URL, init?: RequestInit) => Response>> {
  let attempt = 0;
  const fake = vi.fn<(url: URL, init?: RequestInit) => Response>(() => {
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

describe('the archive read', () => {
  it('asks again when the host answers with nothing at all, and returns the days', async () => {
    const fake = scriptedFetch([nothingAtAll, answered]);

    await expect(fetchArchive(REQUEST)).resolves.toEqual([FIRST_DAY]);

    expect(fake).toHaveBeenCalledTimes(2);
  });

  it('asks again when the request never completed', async () => {
    const fake = scriptedFetch([neverCompleted, answered]);

    await expect(fetchArchive(REQUEST)).resolves.toEqual([FIRST_DAY]);

    expect(fake).toHaveBeenCalledTimes(2);
  });

  it.each([500, 502, 504])(
    'asks again on a %i, which is a status the client retries',
    async (code) => {
      const fake = scriptedFetch([status(code), answered]);

      await expect(fetchArchive(REQUEST)).resolves.toEqual([FIRST_DAY]);

      expect(fake).toHaveBeenCalledTimes(2);
    },
  );

  it('gives up after three attempts, so a read that keeps blinking still fails', async () => {
    const fake = scriptedFetch([nothingAtAll]);

    await expect(fetchArchive(REQUEST)).rejects.toThrow(/in 3 attempts/);

    expect(fake).toHaveBeenCalledTimes(3);
  });

  it('does not ask again about a coordinate the archive refuses', async () => {
    const fake = scriptedFetch([status(400)]);

    await expect(fetchArchive(REQUEST)).rejects.toThrow(/returned 400/);

    expect(fake).toHaveBeenCalledTimes(1);
  });

  it('does not ask again about a rate limit, because another request makes it worse', async () => {
    const fake = scriptedFetch([status(429)]);

    await expect(fetchArchive(REQUEST)).rejects.toThrow(/returned 429/);

    expect(fake).toHaveBeenCalledTimes(1);
  });

  it('bounds every attempt, so a slow host cannot hold a read open past the timeout', async () => {
    const fake = scriptedFetch([nothingAtAll]);

    await expect(fetchArchive(REQUEST)).rejects.toThrow();

    // The retry lengthens the read and must never unbind it. Each attempt
    // carries its own `AbortSignal.timeout(timeoutMs)`, so the worst case is
    // that ceiling three times over and not a request with no ceiling at all.
    expect(fake.mock.calls).toHaveLength(3);
    for (const call of fake.mock.calls) {
      expect(call[1]?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it('does not ask again when the answer read but the shape was not the one agreed', async () => {
    const fake = scriptedFetch([
      () => new Response(JSON.stringify({ daily: {} }), { status: 200 }),
    ]);

    await expect(fetchArchive(REQUEST)).rejects.toThrow();

    expect(fake).toHaveBeenCalledTimes(1);
  });
});
