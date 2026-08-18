import { describe, expect, it } from 'vitest';

import { replayNoteFor, toObservedDays, type DailyBlock } from './observed.js';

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
