import { describe, expect, it } from 'vitest';

import { multiModelProvider } from './frost.js';
import { median, toForecastDays } from './open-meteo.js';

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

  it('keeps the day on the aggregate reading when no model answered for it', () => {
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

    expect(days).toHaveLength(3);
    expect(days[0]?.temperature_min_c).toBe(7.1);
    expect(days[0]?.temperature_max_c).toBe(18);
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
