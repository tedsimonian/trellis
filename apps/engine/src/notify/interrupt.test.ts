import { readForecast } from '@trellis/domain';
import type {
  ForecastDay,
  ForecastReading,
  FrostAnsweredDay,
  UnitPreferences,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { task } from '../pipeline/fixtures.test-helper.js';
import { composeFrostInterrupt } from './interrupt.js';

/**
 * The one class allowed to break through.
 *
 * What these hold is that it breaks through for exactly one reason: an open
 * frost job at the urgency the high band produces, on the night that frost
 * falls on, with that night in the forecast the generator itself acted on.
 * Everything else is silence.
 */

/** The instant every fixture is judged at, inside the frost job's own window. */
const AT = new Date('2027-04-16T18:00:00Z');

/**
 * A pass at five in the Seoul morning, which is the day before in UTC.
 *
 * The whole of the timezone case in one instant: 2027-04-15T20:00Z is 05:00 on
 * the 16th in Seoul, so a frost on the 16th is tonight where the bed is and a
 * night away if the count is taken off the UTC date, which the title would then
 * name by a weekday.
 */
const SEOUL_MORNING = new Date('2027-04-15T20:00:00Z');

/** The gardener reading Celsius, and the same figure in the other scale. */
const CELSIUS: UnitPreferences = { length: 'metric', temperature: 'celsius' };
const FAHRENHEIT: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

/** One forecast day, with only the fields the interrupt reads worth setting. */
function day(overrides: Partial<FrostAnsweredDay> = {}): FrostAnsweredDay {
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
    temperature_min_source: 'multi_model_median',
    temperature_max_source: 'multi_model_median',
    frost_probability_resolution: 'ensemble',
    frost_member_count: 30,
    ...overrides,
  };
}

/** A forecast in the garden's own timezone, holding whatever days a test gives it. */
function forecast(days: readonly ForecastDay[], timezone = 'America/Chicago'): ForecastReading {
  return readForecast({
    cell_key: '44.98_-93.27',
    latitude: 44.98,
    longitude: -93.27,
    timezone,
    issued_at: '2027-04-16T06:00:00Z',
    provenance: 'a test',
    days: [...days],
  });
}

/**
 * The frost job the high band produces: urgency 5, and about a frost.
 *
 * The stored sentences are the ones a card promoted before 23 August 2026
 * carries, when both frost templates still named a night, and the slots beside
 * them are the figures that sentence was written from. That pairing is what the
 * first case below is about: nothing can rewrite a released row, so the words
 * the push sends have to be written again from those figures.
 */
function frostTask(overrides = {}) {
  return task({
    id: 'task-frost',
    template_id: 'frost.protect.cover',
    slot_values: {
      plant_name: 'tomatoes',
      container_label: 'one raised bed',
      frost_probability_percent: 70,
      temperature_min: -1,
    },
    headline: 'Cover the tomatoes tonight',
    card_body:
      'Frost is likely, at about 70 percent, with a low around -1°C. Cover the one raised bed.',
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
    expect(message?.channel).toBe('frost.interrupt');
    // Written again from the task's own figures rather than read off the
    // sentence promotion froze onto it. The stored headline still says
    // "tonight", because both frost templates were corrected on 23 August 2026
    // and a released row cannot be rewritten; `retell` is what reaches it.
    expect(frostTask().headline).toBe('Cover the tomatoes tonight');
    expect(message?.body).toBe('Cover the tomatoes');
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

  it('holds its one breakthrough for the night the frost falls on', () => {
    // The card carries the warning on the day screen from the morning the task
    // is raised. The push is the one thing that cannot be repeated, because
    // `record_notification` grants a task's claim on this channel once and the
    // task now spans every night of the warning, so spending it two nights early
    // leaves the frost night itself silent.
    const twoNightsOut = composeFrostInterrupt({
      tasks: [frostTask({ window_end: new Date('2027-04-18T23:00:00Z') })],
      forecast: forecast([day({ date: '2027-04-18' })]),
      at: AT,
      units: CELSIUS,
    });

    expect(twoNightsOut).toBeNull();
  });

  it('speaks on the frost night itself, once the pass reaches it', () => {
    // The same card as above, two days on. The night it is about is the night
    // the pass is now standing on, so the one breakthrough is spent here.
    const tonight = composeFrostInterrupt({
      tasks: [frostTask({ window_end: new Date('2027-04-19T00:00:00Z') })],
      forecast: forecast([day({ date: '2027-04-18' }), day({ date: '2027-04-19' })]),
      at: new Date('2027-04-18T18:00:00Z'),
      units: CELSIUS,
    });

    expect(tonight?.title).toBe('Frost tonight, low of -1°C');
  });

  it('names the night its own card is about, not the first one in the forecast', () => {
    // The card is about Sunday. Tonight is frosty too, and the pass has left
    // this card standing because the replacement for tonight never landed,
    // which is what `supersessionsHonoured` does rather than filing nothing.
    // Reading the forecast for a night woke the gardener about tonight, stated
    // tonight's low over a headline about Sunday, and spent this card's one
    // claim doing it, so Sunday itself went by in silence.
    const sunday = frostTask({ window_end: new Date('2027-04-19T00:00:00Z') });
    const message = composeFrostInterrupt({
      tasks: [sunday],
      forecast: forecast([
        day({ date: '2027-04-16', temperature_min_c: -1 }),
        day({ date: '2027-04-17', frost_band: 'none', frost_probability: 0 }),
        day({ date: '2027-04-18', temperature_min_c: -4 }),
      ]),
      at: AT,
      units: CELSIUS,
    });

    expect(message).toBeNull();
  });

  it('claims only the cards about the night it names', () => {
    // One claim per task, granted once. A card about a later night that is
    // swept up by tonight's warning is a card that can never break through on
    // the night it is really about.
    const tonight = frostTask({ id: 'task-tonight' });
    const sunday = frostTask({
      id: 'task-sunday',
      window_end: new Date('2027-04-19T00:00:00Z'),
    });
    const message = composeFrostInterrupt({
      tasks: [tonight, sunday],
      forecast: forecast([day({ date: '2027-04-16' }), day({ date: '2027-04-18' })]),
      at: AT,
      units: CELSIUS,
    });

    expect(message?.taskIds).toEqual(['task-tonight']);
  });

  it('says nothing where the forecast no longer covers the card night', () => {
    // A card can outlive the row it was raised from, and the title has to state
    // that night's low. Reaching for a neighbouring row would be the product
    // stating a figure it never read for the night it is naming.
    expect(
      composeFrostInterrupt({
        tasks: [frostTask()],
        forecast: forecast([day({ date: '2027-04-17' })]),
        at: AT,
        units: CELSIUS,
      }),
    ).toBeNull();
  });

  it('counts the night on the calendar the garden keeps, not the one the engine keeps', () => {
    // Five in the Seoul morning is the previous day in UTC, so a count taken off
    // the UTC date makes tonight's frost a night away: the interrupt would hold
    // its breakthrough for a night that has already been, and the title would
    // name the following weekday for a frost arriving before dawn.
    const message = composeFrostInterrupt({
      tasks: [
        frostTask({
          window_start: SEOUL_MORNING,
          window_end: new Date('2027-04-16T09:00:00Z'),
        }),
      ],
      forecast: forecast([day({ date: '2027-04-16' })], 'Asia/Seoul'),
      at: SEOUL_MORNING,
      units: CELSIUS,
    });

    expect(message?.title).toBe('Frost tonight, low of -1°C');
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

  it('breaks through for a card raised before the band hardened', () => {
    // A frost task spans every night of a warning, so a cold snap first seen at
    // the elevated band carries urgency 4 for the whole of it. Read off the
    // card, whether the gardener is woken on the night the plants die would be
    // decided by a forecast three days old.
    const message = composeFrostInterrupt({
      tasks: [frostTask({ urgency: 4 })],
      forecast: forecast([day({ frost_band: 'high' })]),
      at: AT,
      units: CELSIUS,
    });

    expect(message?.title).toBe('Frost tonight, low of -1°C');
  });

  it('stays quiet for a card raised before the band eased', () => {
    // The mirror of it, and the reason the read is of the forecast rather than
    // of the higher of the two: an interrupt is owed by tonight's weather.
    expect(
      composeFrostInterrupt({
        tasks: [frostTask({ urgency: 5 })],
        forecast: forecast([day({ frost_band: 'elevated', frost_probability: 0.4 })]),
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
    const second = frostTask({
      id: 'task-frost-2',
      slot_values: {
        plant_name: 'basil',
        container_label: 'one raised bed',
        frost_probability_percent: 70,
        temperature_min: -1,
      },
      headline: 'Cover the basil tonight',
    });
    const message = composeFrostInterrupt({
      tasks: [frostTask(), second],
      forecast: forecast([day()]),
      at: AT,
      units: CELSIUS,
    });
    expect(message?.taskIds).toEqual(['task-frost', 'task-frost-2']);
  });
});
