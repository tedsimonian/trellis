import { findFolkMeasure, findHardcodedUnit } from '@trellis/crop-schema/pure';
import { tokens } from '@trellis/design-tokens';
import type { ForecastDay } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { WEATHER_STATEMENTS, establishedWeatherClauses } from './weather-clauses.js';

/** A day with nothing remarkable in it, which each case below moves one field of. */
function day(overrides: Partial<ForecastDay> = {}): ForecastDay {
  return {
    date: '2027-05-18',
    temperature_min_c: 8,
    temperature_max_c: 18,
    precipitation_mm: 0,
    precipitation_probability: null,
    soil_temperature_c: null,
    sunshine_fraction: null,
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: 0,
    frost_band: 'none',
    frost_probability_resolution: 'ensemble',
    frost_member_count: 50,
    ...overrides,
  };
}

/** The sentence one statement states, by the statement's own name. */
function clauseOf(id: string): string {
  const statement = WEATHER_STATEMENTS.find((entry) => entry.id === id);
  if (statement === undefined) throw new Error(`No statement named ${id}.`);
  return statement.clause;
}

describe('what the forecast bears out over a job window', () => {
  it('establishes nothing at all over no days', () => {
    // A statement over an empty run of days would be established by absence,
    // and "every day is frost free" is exactly the sentence an empty array
    // hands out for free. A window the forecast does not reach says nothing.
    expect(establishedWeatherClauses([])).toEqual([]);
  });

  it('says no frost is coming only where no day in the window sees any', () => {
    const clause = clauseOf('no_frost_in_the_window');
    expect(establishedWeatherClauses([day(), day()])).toContain(clause);
    expect(establishedWeatherClauses([day(), day({ frost_band: 'watch' })])).not.toContain(clause);
  });

  it('reads rain off the depth the source published rather than off a threshold', () => {
    const coming = clauseOf('rain_before_the_window_closes');
    const none = clauseOf('no_rain_in_the_window');
    expect(establishedWeatherClauses([day(), day({ precipitation_mm: 0.4 })])).toContain(coming);
    expect(establishedWeatherClauses([day(), day({ precipitation_mm: 0.4 })])).not.toContain(none);
    expect(establishedWeatherClauses([day(), day()])).toContain(none);
  });

  it('says the window dries the ground where the forecast takes more back than it gives', () => {
    const clause = clauseOf('the_window_dries_the_ground');
    const drying = [
      day({ precipitation_mm: 1, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
    ];
    expect(establishedWeatherClauses(drying)).toContain(clause);

    const wetting = [
      day({ precipitation_mm: 9, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
    ];
    expect(establishedWeatherClauses(wetting)).not.toContain(clause);
  });

  it('withdraws the drying statement where one day published no evaporation', () => {
    // Null is nobody having said. A sum treating it as no loss would state a
    // drier window than the forecast did, which is the invention this whole
    // catalogue exists to stop.
    const clause = clauseOf('the_window_dries_the_ground');
    const partial = [
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: null }),
    ];
    expect(establishedWeatherClauses(partial)).not.toContain(clause);
  });
});

describe('the sentences themselves', () => {
  it('names no slot, so any of them may stand beside any template', () => {
    for (const statement of WEATHER_STATEMENTS) {
      expect(statement.clause).not.toContain('{');
    }
  });

  it('states no figure, no folk measure and no unit', () => {
    // Amendments A5 and A6, through the same vocabulary files the crop records
    // and the template catalogue are gated by. These sentences reach a gardener
    // exactly as a template's own do.
    for (const statement of WEATHER_STATEMENTS) {
      expect(statement.clause).not.toMatch(/\d/u);
      expect(findFolkMeasure(statement.clause)).toBeNull();
      expect(findHardcodedUnit(statement.clause)).toBeNull();
    }
  });

  it('reads under the card body cap without a slot to shorten it', () => {
    for (const statement of WEATHER_STATEMENTS) {
      expect(statement.clause.length).toBeLessThanOrEqual(tokens.renderRule.cardBodyMaxChars);
    }
  });

  it('names each statement once', () => {
    const ids = WEATHER_STATEMENTS.map((statement) => statement.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
