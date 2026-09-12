import { afterEach, describe, expect, it, vi } from 'vitest';

import { multiModelProvider } from './frost.js';
import { fetchForecast, median, toForecastDays, type ForecastRequest } from './open-meteo.js';

/** Three days of the aggregate response, in the shape Open-Meteo returns it. */
function aggregate(overrides: Record<string, unknown> = {}): Parameters<typeof toForecastDays>[0] {
  return {
    latitude: 44.98,
    longitude: -93.26,
    timezone: 'America/Chicago',
    daily: {
      time: ['2027-04-15', '2027-04-16', '2027-04-17'],
      temperature_2m_min: [7.1, 1.2, -0.6],
      temperature_2m_max: [18, 4.5, 7.7],
      precipitation_sum: [0.5, 0.3, 0],
      precipitation_probability_max: [10, 40, 0],
      wind_speed_10m_max: [11.9, 27.4, 6.2],
      et0_fao_evapotranspiration: [2.41, 1.08, 0.62],
      soil_temperature_0_to_7cm_mean: [11.3, 5.1, 4.3],
      ...overrides,
    },
  };
}

/** Per-model minima, one series per national model the free tier asks for. */
function members(
  overrides: Record<string, (number | null)[]> = {},
): Parameters<typeof toForecastDays>[1] {
  return {
    daily: {
      time: ['2027-04-15', '2027-04-16', '2027-04-17'],
      temperature_2m_min_gfs_seamless: [7.4, 1.5, -0.2],
      temperature_2m_min_ecmwf_ifs025: [6.8, 0.9, -1.1],
      temperature_2m_min_icon_seamless: [7.2, 1.1, 0.4],
      temperature_2m_min_gem_seamless: [7, 1.4, -0.9],
      temperature_2m_max_gfs_seamless: [31.4, 4.9, 8.1],
      temperature_2m_max_ecmwf_ifs025: [33, 4.1, 7.3],
      temperature_2m_max_icon_seamless: [30.1, 4.7, 7.5],
      temperature_2m_max_gem_seamless: [33.2, 4.3, 7.9],
      ...overrides,
    },
  };
}

describe('the forecast mapper', () => {
  it('maps one row per day, with the values the API gave', () => {
    const days = toForecastDays(aggregate(), members(), multiModelProvider);

    expect(days).toHaveLength(3);
    expect(days[0]?.soil_temperature_c).toBe(11.3);
  });

  it('states the median of the four models rather than whatever best_match picked', () => {
    // The maxima the members report on 15 April are 30.1, 31.4, 33 and 33.2,
    // and the aggregate series says 18. These are the Seoul figures from the
    // investigation of 14 August 2026, where best_match resolved to the
    // Japanese model and read 6 C under the other four.
    const days = toForecastDays(aggregate(), members(), multiModelProvider);

    // The two middle readings are 31.4 and 33, so an even sample averages them.
    expect(days[0]?.temperature_max_c).toBeCloseTo(32.2);
    // The minima are 6.8, 7, 7.2 and 7.4, so the two middles are 7 and 7.2.
    expect(days[0]?.temperature_min_c).toBeCloseTo(7.1);
  });

  it('takes the middle reading when an odd number of models answer', () => {
    const days = toForecastDays(
      aggregate(),
      members({ temperature_2m_max_gem_seamless: [null, 4.3, 7.9] }),
      multiModelProvider,
    );

    // Three answered on 15 April: 30.1, 31.4 and 33.
    expect(days[0]?.temperature_max_c).toBeCloseTo(31.4);
  });

  it('leaves a model that answered nothing out of the median instead of counting it', () => {
    const withGap = toForecastDays(
      aggregate(),
      members({
        temperature_2m_max_gfs_seamless: [null, 4.9, 8.1],
        temperature_2m_min_gfs_seamless: [null, 1.5, -0.2],
      }),
      multiModelProvider,
    );

    expect(withGap).toHaveLength(3);
    // 30.1, 33 and 33.2 answered, so the middle of the three stands.
    expect(withGap[0]?.temperature_max_c).toBeCloseTo(33);
    // 6.8, 7 and 7.2 answered.
    expect(withGap[0]?.temperature_min_c).toBeCloseTo(7);
  });

  it('drops a day no national model answered for, rather than storing it as a day with no frost', () => {
    // The aggregate answered for 15 April and every member model was silent.
    // Before this, the empty member list reached the provider, which read the
    // silence of all four as agreement: the row was stored with a probability
    // of nought, the `none` band and a member count of one that no model
    // supplied. Nothing downstream then proposes a `frost.protect` job, so the
    // gardener is never told to cover anything on a night the product recorded
    // as safe. The day is dropped instead, on the same rule an incomplete
    // aggregate reading is dropped on.
    const days = toForecastDays(
      aggregate(),
      members({
        temperature_2m_min_gfs_seamless: [null, 1.5, -0.2],
        temperature_2m_min_ecmwf_ifs025: [null, 0.9, -1.1],
        temperature_2m_min_icon_seamless: [null, 1.1, 0.4],
        temperature_2m_min_gem_seamless: [null, 1.4, -0.9],
        temperature_2m_max_gfs_seamless: [null, 4.9, 8.1],
        temperature_2m_max_ecmwf_ifs025: [null, 4.1, 7.3],
        temperature_2m_max_icon_seamless: [null, 4.7, 7.5],
        temperature_2m_max_gem_seamless: [null, 4.3, 7.9],
      }),
      multiModelProvider,
    );

    expect(days.map((day) => day.date)).toStrictEqual(['2027-04-16', '2027-04-17']);
    // Stated rather than implied: no stored row anywhere in the result says the
    // silent day was a day with no frost, and none carries the aggregate's own
    // minimum of 7.1 either.
    expect(days.some((day) => day.date === '2027-04-15')).toBe(false);
    for (const day of days) expect(day.frost_member_count).toBeGreaterThan(0);
  });

  it('stores a real count and a real share where only some of the models answered', () => {
    // One model answered for 17 April and it is below freezing. The stored row
    // has to say a share of one out of one rather than one out of four: a
    // sample of one is a thin forecast and `frost_member_count` is the only
    // field that can say so.
    const days = toForecastDays(
      aggregate(),
      members({
        temperature_2m_min_gfs_seamless: [7.4, 1.5, null],
        temperature_2m_min_ecmwf_ifs025: [6.8, 0.9, -1.1],
        temperature_2m_min_icon_seamless: [7.2, 1.1, null],
        temperature_2m_min_gem_seamless: [7, 1.4, null],
      }),
      multiModelProvider,
    );

    const stored = days.find((day) => day.date === '2027-04-17');
    expect(stored?.frost_member_count).toBe(1);
    expect(stored?.frost_probability).toBe(1);
    expect(stored?.frost_band).toBe('high');
    // The one model that answered, and never the aggregate's own -0.6.
    expect(stored?.temperature_min_c).toBe(-1.1);
    expect(stored?.temperature_min_source).toBe('multi_model_median');
  });

  it('says the maximum fell back to the aggregate without saying it of the minimum', () => {
    // Every model answered with a minimum and none with a maximum, so the day
    // keeps its frost figure and its maximum alone falls back to `best_match`.
    // The stored row says that of the maximum and only of the maximum: the
    // minimum is a genuine median of four, it is the figure the frost warning
    // turns on, and one label over the pair would have marked it a fallback and
    // taught the next reader to discount it.
    const days = toForecastDays(
      aggregate(),
      members({
        temperature_2m_max_gfs_seamless: [null, 4.9, 8.1],
        temperature_2m_max_ecmwf_ifs025: [null, 4.1, 7.3],
        temperature_2m_max_icon_seamless: [null, 4.7, 7.5],
        temperature_2m_max_gem_seamless: [null, 4.3, 7.9],
      }),
      multiModelProvider,
    );

    expect(days[0]?.temperature_max_c).toBe(18);
    expect(days[0]?.temperature_max_source).toBe('aggregate');
    expect(days[0]?.temperature_min_c).toBe(7.1);
    expect(days[0]?.temperature_min_source).toBe('multi_model_median');
    // The day the models did answer for states both medians and says so twice.
    expect(days[1]?.temperature_max_source).toBe('multi_model_median');
    expect(days[1]?.temperature_min_source).toBe('multi_model_median');
  });

  it('turns a percentage of rain into a fraction, because that is what the engine reads', () => {
    const days = toForecastDays(aggregate(), members(), multiModelProvider);

    expect(days[1]?.precipitation_probability).toBeCloseTo(0.4);
  });

  it('computes frost probability from the share of models that see it', () => {
    const days = toForecastDays(aggregate(), members(), multiModelProvider);

    expect(days[0]?.frost_probability).toBe(0);
    expect(days[0]?.frost_band).toBe('none');
    // Three of four models put 17 April below freezing.
    expect(days[2]?.frost_probability).toBe(0.75);
    expect(days[2]?.frost_band).toBe('high');
    expect(days[2]?.frost_member_count).toBe(4);
  });

  it('drops a day the API could not give a complete reading for, rather than filling it in', () => {
    const days = toForecastDays(
      aggregate({ temperature_2m_max: [18, null, 7.7] }),
      members(),
      multiModelProvider,
    );

    expect(days.map((day) => day.date)).toStrictEqual(['2027-04-15', '2027-04-17']);
  });

  it('counts only the models that answered, so a missing model narrows the sample honestly', () => {
    const days = toForecastDays(
      aggregate(),
      members({ temperature_2m_min_gem_seamless: [7, 1.4, null] }),
      multiModelProvider,
    );

    expect(days[2]?.frost_member_count).toBe(3);
    // Two of the three that answered are below freezing.
    expect(days[2]?.frost_probability).toBeCloseTo(2 / 3);
  });

  it('carries the wind and the drying the request now asks for', () => {
    const days = toForecastDays(aggregate(), members(), multiModelProvider);

    // In the source's own units: kilometres per hour, because the request names
    // the unit, and millimetres of reference evapotranspiration.
    expect(days[1]?.wind_speed_max_kmh).toBe(27.4);
    expect(days[1]?.reference_evapotranspiration_mm).toBe(1.08);
  });

  it('reports null wind and null drying rather than zero when the API omits them', () => {
    // A recording made before these variables were asked for, and any source
    // that does not publish them, arrive at the mapper exactly this way. Zero
    // would read as a still day that dried nothing, which is a claim.
    const days = toForecastDays(
      aggregate({ wind_speed_10m_max: undefined, et0_fao_evapotranspiration: undefined }),
      members(),
      multiModelProvider,
    );

    expect(days[0]?.wind_speed_max_kmh).toBeNull();
    expect(days[0]?.reference_evapotranspiration_mm).toBeNull();
  });

  it('reports null on a single day the source published nothing for', () => {
    const days = toForecastDays(
      aggregate({
        wind_speed_10m_max: [11.9, null, 6.2],
        et0_fao_evapotranspiration: [2.41, null, 0.62],
      }),
      members(),
      multiModelProvider,
    );

    expect(days[1]?.wind_speed_max_kmh).toBeNull();
    expect(days[1]?.reference_evapotranspiration_mm).toBeNull();
    expect(days[2]?.wind_speed_max_kmh).toBe(6.2);
  });

  it('reports null soil temperature rather than zero when the API omits it', () => {
    const days = toForecastDays(
      aggregate({ soil_temperature_0_to_7cm_mean: undefined }),
      members(),
      multiModelProvider,
    );

    expect(days[0]?.soil_temperature_c).toBeNull();
  });
});

describe('the median', () => {
  it('averages the two middle readings on an even count', () => {
    expect(median([1, 2, 3, 10])).toBeCloseTo(2.5);
  });

  it('takes the one middle reading on an odd count', () => {
    expect(median([10, 1, 3])).toBe(3);
  });

  it('is unmoved by an outlier, which is the reason it was chosen over a mean', () => {
    expect(median([30.1, 31.4, 33, 33.2])).toBeCloseTo(32.2);
  });

  it('answers null rather than zero when nothing answered', () => {
    expect(median([])).toBeNull();
  });
});

/**
 * What the forecast read does when the service blinks.
 *
 * The walkthrough of 17 August 2026 watched Open-Meteo accept TLS connections
 * and answer nothing at all for about two minutes. PR 156 gave the archive read
 * a retry for that and said plainly that the forecast endpoint still had none,
 * so a gardener who answered seven onboarding questions could reach the end of
 * them and be handed no forecast. `fetchForecast` reads twice per forecast, so
 * one blink of either read was enough. Both now share `readOpenMeteo`: take that
 * away and both of these fail.
 */

/** One request, small enough to read and short enough not to slow the suite. */
const FORECAST_REQUEST: ForecastRequest = {
  host: 'https://api.example',
  latitude: 44.98,
  longitude: -93.26,
  timezone: 'America/Chicago',
  cellKey: '44.98_-93.26',
  timeoutMs: 1_000,
  provider: multiModelProvider,
};

/** When the forecast was retrieved, injected rather than read off the clock. */
const ISSUED_AT = new Date('2027-04-15T06:00:00Z');

/** The parameter only the per-model request carries, which is what tells the two reads apart. */
const MEMBER_PARAMETER = 'models';

/** An empty 200, which is what a host that returns nothing at all sends. */
function nothingAtAll(): Response {
  return new Response('', { status: 200 });
}

/** The body Open-Meteo would answer one of the two forecast URLs with. */
function answerFor(url: URL): Response {
  const body = url.searchParams.has(MEMBER_PARAMETER) ? members() : aggregate();
  return new Response(JSON.stringify(body), { status: 200 });
}

/**
 * Puts a `fetch` in place that answers each forecast URL, after blinking at some.
 *
 * The two reads run together, so a count of leading calls is not a count of
 * attempts at one URL. `blinks` is how many calls answer with nothing at all
 * before the host comes back, and `dark` names a URL that never comes back at
 * all: it is the aggregate read, so the per-model read finishes on its first
 * attempt and the attempt count left in the spy is the dark read's own.
 *
 * @param options - How many calls blink, and whether the aggregate read stays dark.
 * @returns The spy, so a test can count the attempts and read what each was asked with.
 */
function scriptedFetch(options: {
  blinks?: number;
  dark?: boolean;
}): ReturnType<typeof vi.fn<(url: URL, init?: RequestInit) => Response>> {
  let blinked = 0;
  const fake = vi.fn<(url: URL, init?: RequestInit) => Response>((url) => {
    if (options.dark === true && !url.searchParams.has(MEMBER_PARAMETER)) return nothingAtAll();
    if (blinked < (options.blinks ?? 0)) {
      blinked += 1;
      return nothingAtAll();
    }
    return answerFor(url);
  });
  vi.stubGlobal('fetch', fake);
  return fake;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the forecast read', () => {
  it('asks again when the host answers with nothing at all, so the forecast still arrives', async () => {
    const fake = scriptedFetch({ blinks: 1 });

    const forecast = await fetchForecast(FORECAST_REQUEST, ISSUED_AT);

    // Three calls for two reads: the blink, the retry that cleared it, and the
    // other read, which answered first time.
    expect(fake).toHaveBeenCalledTimes(3);
    expect(forecast.days).toHaveLength(3);
    expect(forecast.days[0]?.date).toBe('2027-04-15');
  });

  it('never lands a day no model answered for in the forecast it hands back', async () => {
    // The whole way through rather than through the mapper alone: what matters
    // is what a caller stores and the engine later reads, and `fetchForecast`
    // is what parses the rows against the schema they are stored under.
    const silentOnTheFirstDay = members({
      temperature_2m_min_gfs_seamless: [null, 1.5, -0.2],
      temperature_2m_min_ecmwf_ifs025: [null, 0.9, -1.1],
      temperature_2m_min_icon_seamless: [null, 1.1, 0.4],
      temperature_2m_min_gem_seamless: [null, 1.4, -0.9],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn<(url: URL) => Response>((url) => {
        const body = url.searchParams.has(MEMBER_PARAMETER) ? silentOnTheFirstDay : aggregate();
        return new Response(JSON.stringify(body), { status: 200 });
      }),
    );

    const forecast = await fetchForecast(FORECAST_REQUEST, ISSUED_AT);

    expect(forecast.days.map((day) => day.date)).toStrictEqual(['2027-04-16', '2027-04-17']);
    for (const day of forecast.days) {
      expect(day.frost_member_count).toBeGreaterThan(0);
      expect(day.temperature_min_source).toBe('multi_model_median');
      expect(day.temperature_max_source).toBe('multi_model_median');
    }
  });

  it('refuses a forecast the models emptied, rather than handing back no days at all', async () => {
    // Every national model silent for every day the aggregate answered in full,
    // which is what one renamed model id upstream would look like. Dropping a
    // day at a time is right; dropping the whole week leaves an empty day list
    // that reads as a valid forecast the whole way down, and a gardener
    // finishing onboarding with a season covering nothing and no sentence
    // saying why. The read fails instead, so the callers that already state a
    // failed forecast state this one.
    const silentThroughout = members({
      temperature_2m_min_gfs_seamless: [null, null, null],
      temperature_2m_min_ecmwf_ifs025: [null, null, null],
      temperature_2m_min_icon_seamless: [null, null, null],
      temperature_2m_min_gem_seamless: [null, null, null],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn<(url: URL) => Response>((url) => {
        const body = url.searchParams.has(MEMBER_PARAMETER) ? silentThroughout : aggregate();
        return new Response(JSON.stringify(body), { status: 200 });
      }),
    );

    await expect(fetchForecast(FORECAST_REQUEST, ISSUED_AT)).rejects.toThrow(
      /gave a minimum temperature for any day of it/,
    );
  });

  it('hands back the short answer where the aggregate itself carried no complete day', async () => {
    // Not the same failure, and it may not be reported as one. The models are
    // as silent as the case above, and here the aggregate published nothing to
    // drop: there is no forecast to lose, so the read answers with the days it
    // has, which is none of them.
    const empty = aggregate({
      time: [],
      temperature_2m_min: [],
      temperature_2m_max: [],
      precipitation_sum: [],
      precipitation_probability_max: [],
      wind_speed_10m_max: [],
      et0_fao_evapotranspiration: [],
      soil_temperature_0_to_7cm_mean: [],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn<(url: URL) => Response>((url) => {
        const body = url.searchParams.has(MEMBER_PARAMETER) ? members() : empty;
        return new Response(JSON.stringify(body), { status: 200 });
      }),
    );

    const forecast = await fetchForecast(FORECAST_REQUEST, ISSUED_AT);

    expect(forecast.days).toHaveLength(0);
  });

  it('gives up after three attempts, so a host that stays dark is a failure and not a hang', async () => {
    const fake = scriptedFetch({ dark: true });

    await expect(fetchForecast(FORECAST_REQUEST, ISSUED_AT)).rejects.toThrow(/in 3 attempts/);

    // Four calls: three at the dark read and one at the read that answered. The
    // retry lengthens the read and must never unbind it, so every attempt still
    // carries its own `AbortSignal.timeout(timeoutMs)` and the worst case is
    // that ceiling three times over rather than a request with no ceiling.
    expect(fake.mock.calls).toHaveLength(4);
    const signals = fake.mock.calls.map((call) => call[1]?.signal);
    for (const signal of signals) expect(signal).toBeInstanceOf(AbortSignal);

    // A distinct signal per attempt, which is the half that says the bound is
    // still there rather than merely present once. One signal shared across the
    // three attempts would already have fired by the second, so the retry would
    // be reaching a host with no ceiling left on it.
    expect(new Set(signals).size).toBe(signals.length);
  });
});
