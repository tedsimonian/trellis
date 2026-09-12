import { findFolkMeasure, findHardcodedUnit } from '@trellis/crop-schema/pure';
import { tokens } from '@trellis/design-tokens';
import type { ForecastDay } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { TEMPLATES_BY_ID } from './templates.js';
import {
  WEATHER_STATEMENTS,
  establishedWeatherClauses,
  jobWeather,
  type JobWindow,
} from './weather-clauses.js';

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

/**
 * A job whose window the forecast covers whole, in the open air.
 *
 * Each case names the template it is really about, because which sentences a
 * job is offered is now part of what this catalogue decides and the template is
 * the grain it decides at.
 */
function windowOf(
  templateId: string,
  days: readonly ForecastDay[],
  overrides: Partial<JobWindow> = {},
): JobWindow {
  return {
    templateId,
    weather: { standsInTheForecast: true, facesTheNight: true },
    days,
    windowDays: days.length,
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
    expect(establishedWeatherClauses(windowOf('transplant.plant_out', []))).toEqual([]);
  });

  it('says no frost is coming only where no day in the window sees any', () => {
    const clause = clauseOf('no_frost_in_the_window');
    expect(establishedWeatherClauses(windowOf('transplant.plant_out', [day(), day()]))).toContain(
      clause,
    );
    expect(
      establishedWeatherClauses(
        windowOf('transplant.plant_out', [day(), day({ frost_band: 'watch' })]),
      ),
    ).not.toContain(clause);
  });

  it('reads rain off the depth the source published rather than off a threshold', () => {
    const coming = clauseOf('rain_before_the_window_closes');
    const none = clauseOf('no_rain_in_the_window');
    const wet = [day(), day({ precipitation_mm: 0.4 })];
    expect(establishedWeatherClauses(windowOf('transplant.plant_out', wet))).toContain(coming);
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', wet))).not.toContain(none);
    expect(
      establishedWeatherClauses(windowOf('water.outdoor.dry_spell', [day(), day()])),
    ).toContain(none);
  });

  it('says the window dries the ground where the forecast takes more back than it gives', () => {
    const clause = clauseOf('the_window_dries_the_ground');
    const drying = [
      day({ precipitation_mm: 1, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
    ];
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', drying))).toContain(
      clause,
    );

    const wetting = [
      day({ precipitation_mm: 9, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
    ];
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', wetting))).not.toContain(
      clause,
    );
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
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', partial))).not.toContain(
      clause,
    );
  });
});

describe('a window the forecast stopped short of', () => {
  /** Two days of forecast in front of a window three weeks long. */
  const PREFIX = { windowDays: 21 } as const;

  it('withholds every sentence that names the whole window', () => {
    // A live forecast reaches seven days and a direct-sowing window reaches
    // three weeks, so a universal sentence read off the prefix asserts
    // something about fourteen days the source of truth never published.
    const dry = [day(), day()];
    expect(
      establishedWeatherClauses(windowOf('water.outdoor.dry_spell', dry, PREFIX)),
    ).not.toContain(clauseOf('no_rain_in_the_window'));
    expect(establishedWeatherClauses(windowOf('transplant.plant_out', dry, PREFIX))).not.toContain(
      clauseOf('no_frost_in_the_window'),
    );

    const drying = [
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
    ];
    expect(
      establishedWeatherClauses(windowOf('water.outdoor.dry_spell', drying, PREFIX)),
    ).not.toContain(clauseOf('the_window_dries_the_ground'));
  });

  it('keeps the one sentence a single day settles on its own', () => {
    // Rain in the first two days of a three-week window really is rain before
    // that window closes, so a forecast that stops short does not weaken it.
    const wet = [day({ precipitation_mm: 2 }), day()];
    expect(establishedWeatherClauses(windowOf('sow.direct.open_window', wet, PREFIX))).toContain(
      clauseOf('rain_before_the_window_closes'),
    );
  });

  it('offers the whole-window sentence again once the forecast reaches the last day', () => {
    const dry = [day(), day()];
    expect(
      establishedWeatherClauses(windowOf('water.outdoor.dry_spell', dry, { windowDays: 2 })),
    ).toContain(clauseOf('no_rain_in_the_window'));
  });
});

describe('a job carried out under a cover of its own', () => {
  /** A job whose act is under a roof, in a garden the outdoor night still reaches. */
  const UNDER_GLASS: Partial<JobWindow> = {
    weather: { standsInTheForecast: false, facesTheNight: true },
  };

  it('is offered no sentence about rain or evaporation', () => {
    // No rain lands inside a greenhouse, so a sentence about the garden's own
    // rain is not true of a planting out into the bed beside the bench however
    // true it is of the garden around it.
    const wet = [day({ precipitation_mm: 3 })];
    expect(
      establishedWeatherClauses(windowOf('transplant.plant_out', wet, UNDER_GLASS)),
    ).not.toContain(clauseOf('rain_before_the_window_closes'));

    const drying = [day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 })];
    expect(
      establishedWeatherClauses(windowOf('water.outdoor.dry_spell', drying, UNDER_GLASS)),
    ).not.toContain(clauseOf('the_window_dries_the_ground'));
  });

  it('is still offered the sentence about the night', () => {
    // By dawn an unheated house has lost its heat to a clear sky, so it sits
    // close to outside and a greenhouse never suppresses a frost statement.
    expect(
      establishedWeatherClauses(windowOf('transplant.plant_out', [day()], UNDER_GLASS)),
    ).toContain(clauseOf('no_frost_in_the_window'));
  });

  it('is offered nothing at all where the night does not reach it either', () => {
    const indoors: Partial<JobWindow> = {
      weather: { standsInTheForecast: false, facesTheNight: false },
    };
    expect(establishedWeatherClauses(windowOf('sow.direct.open_window', [day()], indoors))).toEqual(
      [],
    );
  });
});

describe('a sentence that argues against the job', () => {
  it('is never offered to the job it argues against', () => {
    // A watering job is raised because the forecast rain falls short of what
    // the crop needs, so "rain is forecast" is an argument for skipping it.
    // Until this filter existed the only thing standing between that sentence
    // and the top of the card was a line in the system prompt.
    const wet = [day({ precipitation_mm: 4 })];
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', wet))).not.toContain(
      clauseOf('rain_before_the_window_closes'),
    );
    expect(establishedWeatherClauses(windowOf('sow.direct.open_window', wet))).toContain(
      clauseOf('rain_before_the_window_closes'),
    );
  });

  it('withholds a dry window from a sowing and offers it to a watering', () => {
    const dry = [day(), day()];
    expect(establishedWeatherClauses(windowOf('sow.direct.open_window', dry))).not.toContain(
      clauseOf('no_rain_in_the_window'),
    );
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', dry))).toContain(
      clauseOf('no_rain_in_the_window'),
    );
  });
});

describe('which weather a job is carried out in', () => {
  it('puts a sowing under cover out of both weathers, wherever the space is', () => {
    expect(jobWeather('sow.indoor', 'outdoor')).toEqual({
      standsInTheForecast: false,
      facesTheNight: false,
    });
  });

  it('puts a job in an outdoor space in both', () => {
    // A hardening-off day and a planting out are carried out in the open even
    // though the plant they act on is still standing in a tray, which is why
    // the planting-shaped reading in `generate.ts` cannot answer this.
    for (const family of ['harden_off', 'transplant', 'sow.direct'] as const) {
      expect(jobWeather(family, 'outdoor')).toEqual({
        standsInTheForecast: true,
        facesTheNight: true,
      });
    }
  });

  it('takes the day away from a greenhouse and leaves it the night', () => {
    expect(jobWeather('transplant', 'greenhouse')).toEqual({
      standsInTheForecast: false,
      facesTheNight: true,
    });
  });

  it('leaves a dwelling neither', () => {
    expect(jobWeather('sow.direct', 'indoor')).toEqual({
      standsInTheForecast: false,
      facesTheNight: false,
    });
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

  it('argues for at least one template, or it could never be offered at all', () => {
    for (const statement of WEATHER_STATEMENTS) {
      expect(statement.argues_for.length).toBeGreaterThan(0);
    }
  });

  it('names only templates that exist and really do let a model choose', () => {
    // A name that has rotted, or one on a template that stopped declaring a
    // writable clause, is a statement nothing can ever reach. The catalogue is
    // the thing being asked here rather than the file it is written in.
    for (const statement of WEATHER_STATEMENTS) {
      for (const templateId of statement.argues_for) {
        const template = TEMPLATES_BY_ID.get(templateId);
        expect(template, `${statement.id} names ${templateId}`).toBeDefined();
        expect(template?.model_writable_slots, `${templateId} lets a model choose`).toContain(
          'connective_weather_clause',
        );
      }
    }
  });
});

describe('the hardening-off run, which is why the grain is the template', () => {
  /** Every day of the run is a one-day window, and today is frost free. */
  const FROST_FREE = [day()];

  it('offers the frost-free night only to the step that leaves the plants out', () => {
    // `harden_off.overnight` is the one step whose act is the night, and its
    // own curated sentence already says exactly this.
    expect(establishedWeatherClauses(windowOf('harden_off.overnight', FROST_FREE))).toContain(
      clauseOf('no_frost_in_the_window'),
    );
  });

  it('withholds it from the three steps that end with the plants coming back in', () => {
    // A one-hour shaded session in the afternoon is not a night the plants
    // spend outside, so a frost-free night cannot be the reason for it. Family
    // grain could not tell these three from the one above.
    for (const templateId of [
      'harden_off.first_day',
      'harden_off.sheltered',
      'harden_off.open_sun',
    ]) {
      expect(establishedWeatherClauses(windowOf(templateId, FROST_FREE))).toEqual([]);
    }
  });
});
