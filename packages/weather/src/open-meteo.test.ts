import { describe, expect, it } from 'vitest';

import { multiModelProvider } from './frost.js';
import { toForecastDays } from './open-meteo.js';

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
      ...overrides,
    },
  };
}

describe('the forecast mapper', () => {
  it('maps one row per day, with the values the API gave', () => {
    const days = toForecastDays(aggregate(), members(), multiModelProvider);

    expect(days).toHaveLength(3);
    expect(days[0]?.temperature_min_c).toBe(7.1);
    expect(days[0]?.soil_temperature_c).toBe(11.3);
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

  it('reports null soil temperature rather than zero when the API omits it', () => {
    const days = toForecastDays(
      aggregate({ soil_temperature_0_to_7cm_mean: undefined }),
      members(),
      multiModelProvider,
    );

    expect(days[0]?.soil_temperature_c).toBeNull();
  });
});
