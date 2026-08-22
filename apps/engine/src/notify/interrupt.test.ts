import type { Forecast, ForecastDay, UnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { task } from '../pipeline/fixtures.test-helper.js';
import { composeFrostInterrupt } from './interrupt.js';

/**
 * The one class allowed to break through.
 *
 * What these hold is that it breaks through for exactly one reason: an open
 * frost job at the urgency the high band produces, with a night in the forecast
 * that the generator itself would have acted on. Everything else is silence.
 */

/** The instant every fixture is judged at, inside the frost job's own window. */
const AT = new Date('2027-04-16T18:00:00Z');

/** The gardener reading Celsius, and the same figure in the other scale. */
const CELSIUS: UnitPreferences = { length: 'metric', temperature: 'celsius' };
const FAHRENHEIT: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

/** One forecast day, with only the fields the interrupt reads worth setting. */
function day(overrides: Partial<ForecastDay> = {}): ForecastDay {
  return {
    date: '2027-04-16',
    temperature_min_c: -1,
    temperature_max_c: 9,
    precipitation_mm: 0,
    precipitation_probability: 0,
    soil_temperature_c: 6,
    sunshine_fraction: 0.5,
    // Null because no rule reads either yet: the two came back so a threshold
    // can be derived from recordings, and deriving one is a design decision.
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: 0.7,
    frost_band: 'high',
    frost_probability_resolution: 'ensemble',
    frost_member_count: 30,
    ...overrides,
  };
}

/** A forecast in the garden's own timezone, holding whatever days a test gives it. */
function forecast(days: readonly ForecastDay[]): Forecast {
  return {
    cell_key: '44.98_-93.27',
    latitude: 44.98,
    longitude: -93.27,
    timezone: 'America/Chicago',
    issued_at: '2027-04-16T06:00:00Z',
    provenance: 'a test',
    days: [...days],
  };
}

/** The frost job the high band produces: urgency 5, and about a frost. */
function frostTask(overrides = {}) {
  return task({
    id: 'task-frost',
    template_id: 'frost.protect.cover',
    headline: 'Cover the tomatoes tonight',
    card_body: 'Frost is likely, at about 70 percent, with a low around -1°C.',
    urgency: 5,
    window_start: new Date('2027-04-16T00:00:00Z'),
    window_end: new Date('2027-04-17T00:00:00Z'),
    ...overrides,
  });
}

describe('composeFrostInterrupt', () => {
  it('states the number, because that is what a beginner acts on', () => {
    const message = composeFrostInterrupt({
      tasks: [frostTask()],
      forecast: forecast([day()]),
      at: AT,
      units: CELSIUS,
    });
    expect(message?.title).toBe('Frost tonight, low of -1°C');
    expect(message?.body).toBe('Cover the tomatoes tonight');
    expect(message?.channel).toBe('frost.interrupt');
  });

  it('states it in the scale the gardener reads', () => {
    const message = composeFrostInterrupt({
      tasks: [frostTask()],
      forecast: forecast([day()]),
      at: AT,
      units: FAHRENHEIT,
    });
    expect(message?.title).toBe('Frost tonight, low of 30°F');
  });

  it('names the night when the frost is not tonight', () => {
    const message = composeFrostInterrupt({
      tasks: [frostTask()],
      forecast: forecast([day({ date: '2027-04-18' })]),
      at: AT,
      units: CELSIUS,
    });
    expect(message?.title).toBe('Frost on Sunday night, low of -1°C');
  });

  it('says nothing where no frost job is open', () => {
    expect(
      composeFrostInterrupt({
        tasks: [task()],
        forecast: forecast([day()]),
        at: AT,
        units: CELSIUS,
      }),
    ).toBeNull();
  });

  it('says nothing for a frost job the digest already carries', () => {
    // The elevated band lands at urgency 4, which rides the morning message.
    // That is the whole difference between a warning and a nag.
    expect(
      composeFrostInterrupt({
        tasks: [frostTask({ urgency: 4 })],
        forecast: forecast([day({ frost_band: 'elevated' })]),
        at: AT,
        units: CELSIUS,
      }),
    ).toBeNull();
  });

  it('says nothing once the window has closed', () => {
    const tooLate = new Date('2027-04-18T00:00:00Z');
    expect(
      composeFrostInterrupt({
        tasks: [frostTask()],
        forecast: forecast([day()]),
        at: tooLate,
        units: CELSIUS,
      }),
    ).toBeNull();
  });

  it('says nothing where the forecast holds no night worth acting on', () => {
    expect(
      composeFrostInterrupt({
        tasks: [frostTask()],
        forecast: forecast([day({ frost_band: 'watch', frost_probability: 0.2 })]),
        at: AT,
        units: CELSIUS,
      }),
    ).toBeNull();
  });

  it('claims every frost job in the space, so one frost is one warning', () => {
    const second = frostTask({ id: 'task-frost-2', headline: 'Cover the basil tonight' });
    const message = composeFrostInterrupt({
      tasks: [frostTask(), second],
      forecast: forecast([day()]),
      at: AT,
      units: CELSIUS,
    });
    expect(message?.taskIds).toEqual(['task-frost', 'task-frost-2']);
  });
});
