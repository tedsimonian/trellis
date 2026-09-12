import { findFolkMeasure, findHardcodedUnit } from '@trellis/crop-schema/pure';
import { tokens } from '@trellis/design-tokens';
import { addDays, formatIsoDate, parseIsoDate } from '@trellis/domain';
import type { ForecastDay, FrostAnsweredDay, FrostUnansweredDay } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { TEMPLATES_BY_ID } from './templates.js';
import {
  WEATHER_STATEMENTS,
  establishedWeatherClauses,
  jobWeather,
  type JobWindow,
} from './weather-clauses.js';

/** A day with nothing remarkable in it, which each case below moves one field of. */
function day(overrides: Partial<FrostAnsweredDay> = {}): FrostAnsweredDay {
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
    temperature_min_source: 'multi_model_median',
    temperature_max_source: 'multi_model_median',
    frost_probability: 0,
    frost_band: 'none',
    frost_probability_resolution: 'ensemble',
    frost_member_count: 50,
    ...overrides,
  };
}

/**
 * The same day with no member or model behind its night.
 *
 * Every measured figure stands, the two temperatures included, because they
 * fall back to the source's own aggregate. What is gone is the frost answer.
 *
 * @param overrides - Anything the case states for itself.
 * @returns The day.
 */
function dayNobodyAnsweredFor(overrides: Partial<FrostUnansweredDay> = {}): FrostUnansweredDay {
  return {
    ...day(),
    temperature_min_source: 'aggregate',
    temperature_max_source: 'aggregate',
    frost_probability: null,
    frost_band: null,
    frost_member_count: 0,
    ...overrides,
  };
}

/** The day every window here opens on, which every date below is counted from. */
const WINDOW_OPENS = '2027-05-18';

/** The date that many days after the window opens. */
function dateAfter(days: number): string {
  return formatIsoDate(addDays(parseIsoDate(WINDOW_OPENS), days));
}

/** A run of consecutive dates, which is what a window is. */
function datesFor(count: number): readonly string[] {
  return Array.from({ length: count }, (_, index) => dateAfter(index));
}

/**
 * A job whose stated stretch the forecast covers whole, in the open air.
 *
 * Each case names the template it is really about, because which sentences a
 * job is offered is now part of what this catalogue decides and the template is
 * the grain it decides at.
 *
 * The days are re-dated into a consecutive run and both runs of dates are given
 * the same ones, because which date is the last one decides what a sentence
 * saying "before the last day to do this" may be read off. A run of rows all
 * carrying one date would let that sentence be proved on the day it excludes.
 *
 * The stated stretch is the window here, which is the job that can already be
 * done today. A case about a window that opens later states both runs itself.
 */
function windowOf(
  templateId: string,
  days: readonly ForecastDay[],
  overrides: Partial<JobWindow> = {},
): JobWindow {
  const dated = days.map((day, index) => ({ ...day, date: dateAfter(index) }));
  const windowDates = overrides.windowDates ?? datesFor(dated.length);
  return {
    templateId,
    weather: { standsInTheForecast: true, facesTheNight: true },
    days: dated,
    statedDates: windowDates,
    windowDates,
    ...overrides,
  };
}

/**
 * A window stated by its own dates, for the cases that turn on which date is which.
 *
 * `windowOf` dates a run of days for a case that only cares how many there are.
 * A case about the window's last day, or about a forecast with a hole in it,
 * has to say which date each row carries and which dates the window really has.
 */
function windowDated(
  templateId: string,
  windowDates: readonly string[],
  days: readonly ForecastDay[],
): JobWindow {
  return {
    templateId,
    weather: { standsInTheForecast: true, facesTheNight: true },
    days,
    statedDates: windowDates,
    windowDates,
  };
}

/**
 * A job whose window opens after the day the pass stands on.
 *
 * A sowing card is released up to `SOWING_LOOKAHEAD_DAYS` before its calendar
 * band opens, so this is the ordinary shape of a released sowing rather than a
 * corner: the window sits wholly ahead, the seven-day forecast reaches all of
 * it, and every sentence offered still says "between now and the last day".
 *
 * @param templateId - The template the job is written from.
 * @param opensAfter - How many days after the pass's own day the window opens.
 * @param days - The forecast rows, dated from the pass's own day forward.
 */
function windowOpeningLater(
  templateId: string,
  opensAfter: number,
  days: readonly ForecastDay[],
): JobWindow {
  const dated = days.map((day, index) => ({ ...day, date: dateAfter(index) }));
  const statedDates = datesFor(dated.length);
  return {
    templateId,
    weather: { standsInTheForecast: true, facesTheNight: true },
    days: dated,
    statedDates,
    windowDates: statedDates.slice(opensAfter),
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
    const clause = clauseOf('no_frost_in_the_stretch');
    expect(establishedWeatherClauses(windowOf('transplant.plant_out', [day(), day()]))).toContain(
      clause,
    );
    expect(
      establishedWeatherClauses(
        windowOf('transplant.plant_out', [day(), day({ frost_band: 'watch' })]),
      ),
    ).not.toContain(clause);
  });

  it('says no frost is coming only where every night in the window was answered', () => {
    // A night none of the national models gave a minimum temperature for is not
    // a night with no frost. The row keeps its place in the series, so the
    // sentence is read over it rather than over a shorter run, and reading the
    // band alone would have taken the absence of an answer for an answer of
    // none. The job keeps the template's own curated sentence instead.
    const clause = clauseOf('no_frost_in_the_stretch');
    expect(
      establishedWeatherClauses(windowOf('transplant.plant_out', [day(), dayNobodyAnsweredFor()])),
    ).not.toContain(clause);
  });

  it('reads rain off the depth the source published rather than off a threshold', () => {
    const coming = clauseOf('rain_before_the_window_closes');
    const none = clauseOf('no_rain_in_the_stretch');
    const wet = [day({ precipitation_mm: 0.4 }), day()];
    expect(establishedWeatherClauses(windowOf('transplant.plant_out', wet))).toContain(coming);
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', wet))).not.toContain(none);
    expect(
      establishedWeatherClauses(windowOf('water.outdoor.dry_spell', [day(), day()])),
    ).toContain(none);
  });

  it('says the stretch dries the ground where the forecast takes more back than it gives', () => {
    const clause = clauseOf('the_stretch_dries_the_ground');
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
    // Three days, because the drying sum reads the window minus its last day,
    // so a silent last day is a day the statement never asked about anyway.
    const clause = clauseOf('the_stretch_dries_the_ground');
    const partial = [
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: null }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
    ];
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', partial))).not.toContain(
      clause,
    );
  });
});

describe('a window the forecast stopped short of', () => {
  /** Two days of forecast in front of a window three weeks long. */
  const PREFIX: Partial<JobWindow> = { windowDates: datesFor(21) };

  it('withholds every sentence that names the whole window', () => {
    // A live forecast reaches seven days and a direct-sowing window reaches
    // three weeks, so a universal sentence read off the prefix asserts
    // something about fourteen days the source of truth never published.
    const dry = [day(), day()];
    expect(
      establishedWeatherClauses(windowOf('water.outdoor.dry_spell', dry, PREFIX)),
    ).not.toContain(clauseOf('no_rain_in_the_stretch'));
    expect(establishedWeatherClauses(windowOf('transplant.plant_out', dry, PREFIX))).not.toContain(
      clauseOf('no_frost_in_the_stretch'),
    );

    const drying = [
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
    ];
    expect(
      establishedWeatherClauses(windowOf('water.outdoor.dry_spell', drying, PREFIX)),
    ).not.toContain(clauseOf('the_stretch_dries_the_ground'));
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
      establishedWeatherClauses(
        windowOf('water.outdoor.dry_spell', dry, { windowDates: datesFor(2) }),
      ),
    ).toContain(clauseOf('no_rain_in_the_stretch'));
  });
});

describe('a window that opens after the day the pass stands on', () => {
  /** A sowing whose band opens in three days and shuts two days after that. */
  const OPENS_IN_THREE = 3;

  it('reads the nights between now and the window it has not reached yet', () => {
    // The defect this gate closes. `pushSowDirect` starts a sowing window on the
    // day its calendar band opens, and the hold releases the card up to
    // `SOWING_LOOKAHEAD_DAYS` before that, so the window can sit wholly ahead
    // while the forecast reaches every day of it. Read off the window alone,
    // "No frost is in the forecast between now and the last day to do this."
    // was offered on a pass whose own night carried a frost.
    const frostTomorrow = [day(), day({ frost_band: 'watch' }), day(), day(), day(), day()];
    expect(
      establishedWeatherClauses(
        windowOpeningLater('sow.direct.open_window', OPENS_IN_THREE, frostTomorrow),
      ),
    ).not.toContain(clauseOf('no_frost_in_the_stretch'));
  });

  it('still says it where every night between now and the last day is clear', () => {
    const clear = [day(), day(), day(), day(), day(), day()];
    expect(
      establishedWeatherClauses(
        windowOpeningLater('sow.direct.open_window', OPENS_IN_THREE, clear),
      ),
    ).toContain(clauseOf('no_frost_in_the_stretch'));
  });

  it('leaves the sentence one day settles on the window it argues for', () => {
    // Rain the day before a sowing window opens really is rain before the last
    // day to sow, and it is not rain that waters the seed in. A statement one
    // day settles is read over the window rather than over the whole stretch
    // for exactly that reason, and reading it wider would only ever offer a
    // sentence that argues for a job it cannot help.
    const rainInFront = [day({ precipitation_mm: 3 }), day(), day(), day(), day(), day()];
    expect(
      establishedWeatherClauses(
        windowOpeningLater('sow.direct.open_window', OPENS_IN_THREE, rainInFront),
      ),
    ).not.toContain(clauseOf('rain_before_the_window_closes'));

    const rainInside = [day(), day(), day(), day({ precipitation_mm: 3 }), day(), day()];
    expect(
      establishedWeatherClauses(
        windowOpeningLater('sow.direct.open_window', OPENS_IN_THREE, rainInside),
      ),
    ).toContain(clauseOf('rain_before_the_window_closes'));
  });

  it('reads a sum from now, because a sum is not an existence', () => {
    // `the_stretch_dries_the_ground` says "before the last day to do this" and
    // every day of that stretch bears on it, so it is read from the day the
    // pass stands on. Twelve millimetres in front of the window and three days
    // of evaporation inside it sum to a ground that is not drying, and reading
    // the window alone would have said it was.
    const wetThenThirsty = [
      day({ precipitation_mm: 12, reference_evapotranspiration_mm: 1 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
      day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
    ];
    expect(
      establishedWeatherClauses(windowOpeningLater('water.outdoor.dry_spell', 1, wetThenThirsty)),
    ).not.toContain(clauseOf('the_stretch_dries_the_ground'));
  });

  it('withholds it where the forecast reaches the window but not the days before it', () => {
    // Coverage is counted over the stretch the sentence names rather than over
    // the window, so a forecast that starts inside the window leaves the nights
    // in front of it unread and the sentence unproved.
    const fromTheWindowOn = datesFor(6)
      .slice(OPENS_IN_THREE)
      .map((date) => day({ date }));
    expect(
      establishedWeatherClauses({
        templateId: 'sow.direct.open_window',
        weather: { standsInTheForecast: true, facesTheNight: true },
        days: fromTheWindowOn,
        statedDates: datesFor(6),
        windowDates: datesFor(6).slice(OPENS_IN_THREE),
      }),
    ).not.toContain(clauseOf('no_frost_in_the_stretch'));
  });
});

describe('a sentence that names the days before the last one', () => {
  /** A week-long window, which is the shortest a direct sowing is given. */
  const A_WEEK = datesFor(7);

  /** The last day of that week, which is the day the job has to be done by. */
  const LAST = A_WEEK.length - 1;

  it('is not read off the one day its own wording excludes', () => {
    // `before` reads exclusively, which this repository settled on 22 August
    // 2026 and the app acted on, so the deadline day is a day the sentence says
    // nothing about. Rain that falls only on it is not rain before it.
    const rainOnTheLastDay = A_WEEK.map((date, index) =>
      day({ date, precipitation_mm: index === LAST ? 4 : 0 }),
    );
    expect(
      establishedWeatherClauses(windowDated('sow.direct.open_window', A_WEEK, rainOnTheLastDay)),
    ).not.toContain(clauseOf('rain_before_the_window_closes'));
  });

  it('is read off any earlier day of the same window', () => {
    const rainTheDayBefore = A_WEEK.map((date, index) =>
      day({ date, precipitation_mm: index === LAST - 1 ? 4 : 0 }),
    );
    expect(
      establishedWeatherClauses(windowDated('sow.direct.open_window', A_WEEK, rainTheDayBefore)),
    ).toContain(clauseOf('rain_before_the_window_closes'));
  });

  it("reads the window's own last date rather than the last row handed over", () => {
    // A forecast with a hole in it reaches the last day of the window without
    // reaching all of them, so the row that happens to come last really is the
    // deadline day. Dropping the last row instead of reading the date would
    // take the wrong day out and prove the sentence on the one it excludes.
    const gapped = A_WEEK.map((date, index) =>
      day({ date, precipitation_mm: index === LAST ? 4 : 0 }),
    ).filter((_, index) => index === 0 || index === LAST);
    expect(
      establishedWeatherClauses(windowDated('sow.direct.open_window', A_WEEK, gapped)),
    ).not.toContain(clauseOf('rain_before_the_window_closes'));
  });

  it('narrows the drying sum the same way, because it is the same construction', () => {
    // Wet at the start and thirsty on the last day. Summed over the whole
    // window the ground dries; summed over the days the sentence names it does
    // not, and the sentence says "before the last day to do this".
    const dates = datesFor(3);
    const thirstyLast = dates.map((date, index) =>
      index === dates.length - 1
        ? day({ date, precipitation_mm: 0, reference_evapotranspiration_mm: 9 })
        : day({ date, precipitation_mm: index === 0 ? 4 : 0, reference_evapotranspiration_mm: 1 }),
    );
    expect(
      establishedWeatherClauses(windowDated('water.outdoor.dry_spell', dates, thirstyLast)),
    ).not.toContain(clauseOf('the_stretch_dries_the_ground'));
  });

  it('still states the drying sum where the days before the last one carry it', () => {
    const dates = datesFor(3);
    const drying = dates.map((date) =>
      day({ date, precipitation_mm: 0, reference_evapotranspiration_mm: 3 }),
    );
    expect(
      establishedWeatherClauses(windowDated('water.outdoor.dry_spell', dates, drying)),
    ).toContain(clauseOf('the_stretch_dries_the_ground'));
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
    ).not.toContain(clauseOf('the_stretch_dries_the_ground'));
  });

  it('is still offered the sentence about the night', () => {
    // By dawn an unheated house has lost its heat to a clear sky, so it sits
    // close to outside and a greenhouse never suppresses a frost statement.
    // Two days because a planting-out window is five to ten of them, and a
    // sentence written as a stretch is refused a window of one.
    expect(
      establishedWeatherClauses(windowOf('transplant.plant_out', [day(), day()], UNDER_GLASS)),
    ).toContain(clauseOf('no_frost_in_the_stretch'));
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
    const wet = [day({ precipitation_mm: 4 }), day()];
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', wet))).not.toContain(
      clauseOf('rain_before_the_window_closes'),
    );
    expect(establishedWeatherClauses(windowOf('sow.direct.open_window', wet))).toContain(
      clauseOf('rain_before_the_window_closes'),
    );
  });

  it('tells two templates of one family apart, which is why the grain is the template', () => {
    // Rain waters a plant into its hole outdoors and never reaches the bed
    // beside the bench, and both jobs are `transplant`. The exposure gate
    // cannot catch this one: the bed under glass stands in a garden the
    // forecast describes perfectly well.
    const wet = [day({ precipitation_mm: 3 }), day()];
    expect(establishedWeatherClauses(windowOf('transplant.plant_out', wet))).toContain(
      clauseOf('rain_before_the_window_closes'),
    );
    expect(
      establishedWeatherClauses(windowOf('transplant.plant_out_greenhouse', wet)),
    ).not.toContain(clauseOf('rain_before_the_window_closes'));
  });

  it('withholds a dry window from a sowing and offers it to a watering', () => {
    const dry = [day(), day()];
    expect(establishedWeatherClauses(windowOf('sow.direct.open_window', dry))).not.toContain(
      clauseOf('no_rain_in_the_stretch'),
    );
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', dry))).toContain(
      clauseOf('no_rain_in_the_stretch'),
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

  it('is read over the whole stretch wherever its wording names a run of days', () => {
    // What makes the wording gate safe to count off the stretch rather than off
    // the window. A sentence worded as a run of days clears that gate on a
    // stretch of four, and were one day enough to settle it, `daysProving`
    // would then read it over the window alone: four days named, one day
    // proved. The two fields are independent on purpose, so the pairing is the
    // catalogue's to keep rather than the type system's.
    for (const statement of WEATHER_STATEMENTS) {
      if (statement.wording !== 'spans_a_run_of_days') continue;
      expect(statement.reach, `${statement.id} names a run of days`).toBe('every_day_bears_on_it');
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

describe('the hardening-off run, which is one day at a time', () => {
  /** Every day of the run is one day long, window and stretch alike, and today is frost free. */
  const FROST_FREE = [day()];

  /** Every step of the run, in the order the gardener meets them. */
  const EVERY_STEP = [
    'harden_off.first_day',
    'harden_off.sheltered',
    'harden_off.open_sun',
    'harden_off.overnight',
  ];

  it('offers no step of the run anything at all', () => {
    // `WINDOW_BOUNDS_BY_FAMILY.harden_off` is exactly twenty-four hours,
    // because one card is one day of the run rather than the run itself. So
    // every one of these windows is today, and the only sentence that argues
    // for any of them is written as a stretch between now and the last day.
    for (const templateId of EVERY_STEP) {
      expect(establishedWeatherClauses(windowOf(templateId, FROST_FREE))).toEqual([]);
    }
  });

  it('still tells the overnight step apart from the three that end indoors', () => {
    // The window rule above is not the template rule, and this is what says so:
    // give the same four a window with a run of days in it and three of them
    // are still offered nothing, because a one-hour shaded session in the
    // afternoon is not a night the plants spend outside. Family grain could not
    // tell the four apart at all.
    const TWO_DAYS: Partial<JobWindow> = { windowDates: datesFor(2) };
    const frostFree = [day(), day()];
    expect(
      establishedWeatherClauses(windowOf('harden_off.overnight', frostFree, TWO_DAYS)),
    ).toContain(clauseOf('no_frost_in_the_stretch'));
    for (const templateId of EVERY_STEP.slice(0, -1)) {
      expect(establishedWeatherClauses(windowOf(templateId, frostFree, TWO_DAYS))).toEqual([]);
    }
  });
});

describe('a window that is a single day', () => {
  it('withholds every sentence written as a stretch of days', () => {
    // `pushWater` asks for one day and the family floor is twenty-four hours,
    // so a watering window is always exactly today. "No rain at all is forecast
    // between now and the last day to do this." reads as a run of days on a
    // window that has one, and on a day the forecast holds rain for tomorrow
    // the gardener reads it as denying that rain.
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', [day()]))).not.toContain(
      clauseOf('no_rain_in_the_stretch'),
    );

    const drying = [day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 })];
    expect(establishedWeatherClauses(windowOf('water.outdoor.dry_spell', drying))).not.toContain(
      clauseOf('the_stretch_dries_the_ground'),
    );

    expect(establishedWeatherClauses(windowOf('transplant.plant_out', [day()]))).not.toContain(
      clauseOf('no_frost_in_the_stretch'),
    );
  });

  it('withholds the sentence about coming rain too, for a different reason', () => {
    // "Rain is forecast before the last day to do this." clears the wording
    // gate, because it names a deadline rather than a run of days. It is
    // withheld here by its own proof set instead: the last day to do the job is
    // today and the window holds no day before it, so there is no day the
    // sentence could be read off.
    const wet = [day({ precipitation_mm: 2 })];
    expect(establishedWeatherClauses(windowOf('sow.direct.open_window', wet))).not.toContain(
      clauseOf('rain_before_the_window_closes'),
    );
  });

  it('offers that sentence as soon as the window has a day before its last', () => {
    const wet = [day({ precipitation_mm: 2 }), day()];
    expect(establishedWeatherClauses(windowOf('sow.direct.open_window', wet))).toContain(
      clauseOf('rain_before_the_window_closes'),
    );
  });

  it('offers the stretch-worded sentence again as soon as the window has two days', () => {
    expect(
      establishedWeatherClauses(windowOf('water.outdoor.dry_spell', [day(), day()])),
    ).toContain(clauseOf('no_rain_in_the_stretch'));
  });

  it('offers a stretch-worded sentence where the window is one day and the stretch is not', () => {
    // The gate reads the run of days the sentence's own wording names, and
    // every sentence here is worded from the day the pass stands on rather than
    // from the day the window opens. A sowing released ahead of a calendar band
    // one day long has a window holding a single date while its sentence speaks
    // for the four days between now and that date, so there is a run of days
    // for it to be about and the forecast reached every one of them.
    //
    // Read off the window this was withheld, which cost a sentence true of the
    // whole stretch rather than admitting a false one: coverage is still
    // counted over the stretch, so nothing here is established by absence.
    const aheadOfTheBand = windowOpeningLater('sow.direct.open_window_unread', 3, [
      day(),
      day(),
      day(),
      day(),
    ]);
    expect(aheadOfTheBand.windowDates).toHaveLength(1);
    expect(aheadOfTheBand.statedDates).toHaveLength(4);
    expect(establishedWeatherClauses(aheadOfTheBand)).toContain(
      clauseOf('no_frost_in_the_stretch'),
    );
  });

  it('withholds a stretch-worded sentence where the rows handed over fall outside the stretch', () => {
    // `establishedWeatherClauses` is public API of this package, so the rows it
    // is handed are a caller's rather than the engine's. `offeredClauses` picks
    // them by date out of the forecast, but nothing in the signature says a
    // caller must, and a caller that hands over whatever forecast it holds sends
    // rows dated outside the stretch along with the ones inside it.
    //
    // Counted as rows, four rows cover a stretch of four days and the gate is
    // satisfied. Two of those rows are dated a week out, so the universal claim
    // is then proved over the two that fall inside the stretch alone, and the
    // two unread days of it are asserted about rather than looked at. That is
    // the establishing by absence this catalogue exists to refuse, arrived at
    // through a count instead of an empty array.
    const insideTheStretch = [
      { ...day(), date: dateAfter(0) },
      { ...day(), date: dateAfter(1) },
    ];
    const outsideTheStretch = [
      { ...day(), date: dateAfter(7) },
      { ...day(), date: dateAfter(8) },
    ];
    const statedDates = datesFor(4);
    const aCallersOwnRows: JobWindow = {
      templateId: 'sow.direct.open_window_unread',
      weather: { standsInTheForecast: true, facesTheNight: true },
      days: [...insideTheStretch, ...outsideTheStretch],
      statedDates,
      windowDates: statedDates.slice(3),
    };
    // The count the old gate read, and the days it really had of the stretch.
    expect(aCallersOwnRows.days).toHaveLength(aCallersOwnRows.statedDates.length);
    expect(aCallersOwnRows.days.filter((row) => statedDates.includes(row.date))).toHaveLength(2);
    expect(establishedWeatherClauses(aCallersOwnRows)).not.toContain(
      clauseOf('no_frost_in_the_stretch'),
    );
    // And the same job with the two missing days really forecast keeps it, so
    // this withholds for the reach of the forecast rather than for the shape of
    // the window.
    expect(
      establishedWeatherClauses({
        ...aCallersOwnRows,
        days: [
          ...insideTheStretch,
          { ...day(), date: dateAfter(2) },
          { ...day(), date: dateAfter(3) },
        ],
      }),
    ).toContain(clauseOf('no_frost_in_the_stretch'));
  });

  it('leaves the two watering sentences with no job left to argue for', () => {
    // The two templates below are the whole of what either statement names,
    // every watering window is one day, and the day here is dry and drying, so
    // this is their entire reachable surface and it is empty. Worth proving
    // rather than leaving to be noticed, because a wording a one-day stretch
    // can keep is what would give them a job back.
    const dryAndDrying = [day({ precipitation_mm: 0, reference_evapotranspiration_mm: 3 })];
    for (const templateId of ['water.outdoor.dry_spell', 'water.outdoor.keep_it_even']) {
      expect(establishedWeatherClauses(windowOf(templateId, dryAndDrying))).toEqual([]);
    }
  });
});
