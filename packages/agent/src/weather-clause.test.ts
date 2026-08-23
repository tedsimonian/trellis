import { describe, expect, it } from 'vitest';

import type { WeatherClauseRequest } from './ports.js';
import { clauseRejection, createWeatherClauseWriter } from './weather-clause.js';
import { everyPurpose, registryOf, stubAdapter } from './registry.test-helper.js';

/** A request shaped like the real one, taken from the watering template's own slots. */
const REQUEST: WeatherClauseRequest = {
  template_id: 'water.outdoor.dry_spell',
  headline: 'Water the lettuce in the raised bed',
  available_slots: { rain_depth: '2 mm', plant_name: 'lettuce' },
  forecast_facts: ['Only 2 mm of rain is forecast over the next three days.'],
  fallback_clause: 'Only {rain_depth} of rain is forecast over the next few days.',
  max_chars: 120,
};

describe('what a model-written clause has to satisfy', () => {
  it('accepts a sentence that names only the slots it was given', () => {
    expect(
      clauseRejection('Only {rain_depth} is due, which will not reach the roots.', REQUEST),
    ).toBeNull();
  });

  it('accepts a sentence with no slot in it at all', () => {
    expect(clauseRejection('The next few days stay dry.', REQUEST)).toBeNull();
  });

  it('refuses a slot the request did not offer', () => {
    // A slot nothing supplied would reach the gardener as a literal brace, and
    // a value nothing validated is the whole failure the slot list prevents.
    expect(clauseRejection('It falls to {low_temp} tonight.', REQUEST)).toContain('{low_temp}');
  });

  it('refuses a figure the model typed instead of taking from a slot', () => {
    expect(clauseRejection('Only 2 of rain is due.', REQUEST)).toContain('figure of its own');
  });

  it('refuses a hardcoded unit, because the gardener chooses their own', () => {
    // Design system amendment A6, through the same vocabulary file the template
    // catalogue and the crop records are gated by.
    expect(clauseRejection('Only {rain_depth} mm is due.', REQUEST)).toContain('names the unit');
  });

  it('refuses a folk measure, because a hand span is not a size', () => {
    // Design system amendment A5, through the same vocabulary file.
    expect(clauseRejection('The soil is dry to a finger depth.', REQUEST)).toContain(
      'folk measure',
    );
  });

  it('measures the cap against the filled sentence rather than the template', () => {
    const long = `The weather has been unusually settled for the time of year and nothing is due to change, so {rain_depth} is all the water this bed will see for a while yet.`;
    expect(clauseRejection(long, REQUEST)).toContain('against a cap of 120');
  });

  it('refuses an empty answer', () => {
    expect(clauseRejection('   ', REQUEST)).toBe('the clause is empty');
  });
});

describe('the clause writer', () => {
  const now = () => new Date('2027-05-18T07:00:00Z');
  const purposes = everyPurpose(['v/model']);

  it('returns a clause that passed every check', async () => {
    const registry = registryOf([{ id: 'v/model' }], purposes);
    const adapter = stubAdapter([{ kind: 'text', text: 'Only {rain_depth} is due this week.' }]);
    const outcome = await createWeatherClauseWriter({ registry, adapter, now }).write(REQUEST);
    expect(outcome.result).toEqual({ ok: true, value: 'Only {rain_depth} is due this week.' });
    expect(outcome.run.purpose).toBe('synthesis.weather_clause');
  });

  it('leaves the provider its own temperature, because this answer is prose', async () => {
    // The counterpart to the review call's pinned zero. A veto is a
    // classification and has to be replayable; a sentence is not, and pinning
    // one here would be spending the only call whose answer is meant to vary.
    const registry = registryOf([{ id: 'v/model' }], purposes);
    const adapter = stubAdapter([{ kind: 'text', text: 'Only {rain_depth} is due this week.' }]);
    await createWeatherClauseWriter({ registry, adapter, now }).write(REQUEST);
    expect(adapter.requests).toHaveLength(1);
    expect(adapter.requests[0]?.temperature).toBeUndefined();
  });

  it('refuses a clause that broke a rule, and says which on the run', async () => {
    const registry = registryOf([{ id: 'v/model' }], purposes);
    const adapter = stubAdapter([{ kind: 'text', text: 'About 2 mm is due this week.' }]);
    const outcome = await createWeatherClauseWriter({ registry, adapter, now }).write(REQUEST);
    expect(outcome.result.ok).toBe(false);
    expect(outcome.run.degraded_reason).toContain('figure of its own');
  });
});
