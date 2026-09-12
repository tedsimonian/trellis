import { describe, expect, it } from 'vitest';

import { forecastDaySchema } from './weather.js';

/**
 * A day exactly as a recording written before 18 August 2026 carries it.
 *
 * Every key is present and no key is invented: this is the shape
 * `data/fixtures/weather/44.98_-93.26_2027-04-15.json` is committed in. The
 * point of the case is that adding a field to a schema must never make the
 * repository's own committed data unreadable.
 */
const BEFORE_THE_FIELDS_EXISTED = {
  date: '2027-04-15',
  temperature_min_c: 7.1,
  temperature_max_c: 18,
  precipitation_mm: 0.5,
  precipitation_probability: 0.1,
  soil_temperature_c: 11.3,
  frost_probability: 0,
  frost_band: 'none',
  frost_probability_resolution: 'multi_model',
  frost_member_count: 4,
};

describe('a forecast day', () => {
  it('parses a recording taken before wind and drying were asked for', () => {
    const day = forecastDaySchema.parse(BEFORE_THE_FIELDS_EXISTED);

    // Null rather than zero, which is the same answer `sunshine_fraction` gives
    // to the same question: nobody measured it, and a zero would be a claim.
    expect(day.wind_speed_max_kmh).toBeNull();
    expect(day.reference_evapotranspiration_mm).toBeNull();
    expect(day.sunshine_fraction).toBeNull();
  });

  it('leaves a recording that predates the temperature sources saying nothing about them', () => {
    // Null on both rather than a median on either. The recording was written
    // before anything asked where its figures came from, so the only true
    // answer is that nobody said, and filling one in here would be the same
    // invention the field exists to make impossible.
    const day = forecastDaySchema.parse(BEFORE_THE_FIELDS_EXISTED);

    expect(day.temperature_min_source).toBeNull();
    expect(day.temperature_max_source).toBeNull();
  });

  it('records the two temperature sources apart, because the two fall back apart', () => {
    // A maximum that fell back to the aggregate may not mark a minimum that is
    // a genuine median: the minimum is the figure the frost warning turns on,
    // and a reader checking it has to read its own provenance.
    const day = forecastDaySchema.parse({
      ...BEFORE_THE_FIELDS_EXISTED,
      temperature_min_source: 'multi_model_median',
      temperature_max_source: 'aggregate',
    });

    expect(day.temperature_min_source).toBe('multi_model_median');
    expect(day.temperature_max_source).toBe('aggregate');
  });

  it('parses a recording taken after them, and keeps the source s own figures', () => {
    const day = forecastDaySchema.parse({
      ...BEFORE_THE_FIELDS_EXISTED,
      sunshine_fraction: 0.91,
      wind_speed_max_kmh: 27.4,
      reference_evapotranspiration_mm: 1.08,
    });

    expect(day.wind_speed_max_kmh).toBe(27.4);
    expect(day.reference_evapotranspiration_mm).toBe(1.08);
  });

  it('accepts a genuinely still, genuinely undrying day, because both are readings', () => {
    const day = forecastDaySchema.parse({
      ...BEFORE_THE_FIELDS_EXISTED,
      wind_speed_max_kmh: 0,
      reference_evapotranspiration_mm: 0,
    });

    expect(day.wind_speed_max_kmh).toBe(0);
    expect(day.reference_evapotranspiration_mm).toBe(0);
  });

  it('refuses a negative wind or a negative drying, which no source publishes', () => {
    expect(() =>
      forecastDaySchema.parse({ ...BEFORE_THE_FIELDS_EXISTED, wind_speed_max_kmh: -1 }),
    ).toThrow();
    expect(() =>
      forecastDaySchema.parse({
        ...BEFORE_THE_FIELDS_EXISTED,
        reference_evapotranspiration_mm: -0.1,
      }),
    ).toThrow();
  });
});
