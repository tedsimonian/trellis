import { describe, expect, it } from 'vitest';

import type { WeatherClauseRequest } from './ports.js';
import {
  CLAUSE_TEMPERATURE,
  clauseChoice,
  clauseRejection,
  createWeatherClauseWriter,
} from './weather-clause.js';
import { everyPurpose, registryOf, stubAdapter } from './registry.test-helper.js';

/** The template's own curated sentence, which is always the first thing offered. */
const FALLBACK = 'Only {rain_depth} of rain is forecast over the next few days.';

/** A statement the engine proved against the forecast days this window covers. */
const PROVEN = 'The forecast takes more water back out of the ground than it puts in.';

/** A request shaped like the real one, taken from the watering template's own slots. */
const REQUEST: WeatherClauseRequest = {
  template_id: 'water.outdoor.dry_spell',
  headline: 'Water the lettuce in the raised bed',
  available_slots: { rain_depth: '2 mm', plant_name: 'lettuce' },
  offered_clauses: [FALLBACK, PROVEN],
  max_chars: 120,
};

describe('which offered sentence an answer names', () => {
  it('reads a bare number as the sentence it numbers', () => {
    expect(clauseChoice('2', REQUEST.offered_clauses)).toEqual({ ok: true, value: PROVEN });
  });

  it('counts from one, so the first number is the sentence already in place', () => {
    expect(clauseChoice('1', REQUEST.offered_clauses)).toEqual({ ok: true, value: FALLBACK });
  });

  it('reads a number a model punctuated, because that is still one number', () => {
    // A small model asked for a bare digit answers "2." often enough to matter,
    // and there is nothing ambiguous about it.
    expect(clauseChoice(' 2. ', REQUEST.offered_clauses)).toEqual({ ok: true, value: PROVEN });
  });

  it('refuses a sentence the model wrote itself, whatever it says', () => {
    // The finding this gate closes. "The ground has stayed dry for a week"
    // passes every form check on a week the forecast recorded rain: it names no
    // slot it was not given, types no figure, uses no folk measure, no unit and
    // no word about our sourcing, and reads well under the cap. It is refused
    // here because it names no number, which is the only thing this answer may
    // be.
    const written = 'The ground has stayed dry for a week.';
    expect(clauseRejection(written, REQUEST)).toBeNull();
    expect(clauseChoice(written, REQUEST.offered_clauses)).toEqual({
      ok: false,
      error: 'the answer names 0 numbers rather than one of the 2 sentences offered',
    });
  });

  it('refuses an answer naming more than one number, rather than guessing which', () => {
    expect(clauseChoice('1 or 2', REQUEST.offered_clauses)).toEqual({
      ok: false,
      error: 'the answer names 2 numbers rather than one of the 2 sentences offered',
    });
  });

  it('refuses a number no sentence was listed under', () => {
    expect(clauseChoice('7', REQUEST.offered_clauses)).toEqual({
      ok: false,
      error: 'the answer names sentence 7, and 2 were offered',
    });
  });
});

describe('what a clause has to satisfy before a gardener reads it', () => {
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

  it('refuses a figure typed instead of taken from a slot', () => {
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

  it('refuses a sentence that says where this product gets its information', () => {
    // The one sentence on a card a model has any say over, and the standing
    // rule that no sentence a gardener reads describes our sourcing. Held
    // against a clause rather than against an answer, because the model chooses
    // from this product's own catalogue: the check is what stops a sentence
    // naming our models being added to that catalogue and offered.
    expect(clauseRejection('No model gave a reading for that night.', REQUEST)).toContain(
      'names where this product gets its information',
    );
    expect(clauseRejection('Open-Meteo says the rain holds off.', REQUEST)).toContain('open-meteo');
    expect(clauseRejection('The ensemble is split about tonight.', REQUEST)).toContain('ensemble');
  });

  it('names the word it refused, so the next person can see why', () => {
    expect(clauseRejection('The models disagree about tonight.', REQUEST)).toBe(
      'the clause says "models", which names where this product gets its information',
    );
  });

  it('still accepts the ordinary weather words a clause exists to say', () => {
    // The bar for the sourcing list is that a word cannot be about a garden at
    // all, so the vocabulary of the weather itself is untouched by it.
    expect(clauseRejection('The forecast stays dry and no frost is due.', REQUEST)).toBeNull();
    expect(clauseRejection('Rain arrives before the weather turns.', REQUEST)).toBeNull();
    expect(clauseRejection('Water it in before the soil dries out.', REQUEST)).toBeNull();
  });
});

describe('the clause writer', () => {
  const now = () => new Date('2027-05-18T07:00:00Z');
  const purposes = everyPurpose(['v/model']);
  const registry = () => registryOf([{ id: 'v/model' }], purposes);

  it('hands back the sentence the model chose, and no sentence of its own', async () => {
    const adapter = stubAdapter([{ kind: 'text', text: '2' }]);
    const outcome = await createWeatherClauseWriter({ registry: registry(), adapter, now }).write(
      REQUEST,
    );
    expect(outcome.result).toEqual({ ok: true, value: PROVEN });
    expect(outcome.run.purpose).toBe('synthesis.weather_clause');
  });

  it('pins the temperature, because two identical mornings owe one answer', async () => {
    // The same pinning the review call carries. Left at the provider's own
    // default this was the one call in the product that was not pinned, so the
    // sentence at the top of a job could differ between two runs over the same
    // garden and the same forecast.
    const adapter = stubAdapter([{ kind: 'text', text: '1' }]);
    await createWeatherClauseWriter({ registry: registry(), adapter, now }).write(REQUEST);
    expect(adapter.requests).toHaveLength(1);
    expect(adapter.requests[0]?.temperature).toBe(CLAUSE_TEMPERATURE);
    expect(CLAUSE_TEMPERATURE).toBe(0);
  });

  it('puts the identical request twice, so the same morning cannot be asked two ways', async () => {
    const first = stubAdapter([{ kind: 'text', text: '2' }]);
    const second = stubAdapter([{ kind: 'text', text: '2' }]);
    const one = await createWeatherClauseWriter({
      registry: registry(),
      adapter: first,
      now,
    }).write(REQUEST);
    const two = await createWeatherClauseWriter({
      registry: registry(),
      adapter: second,
      now,
    }).write(REQUEST);
    expect(second.requests[0]).toEqual(first.requests[0]);
    expect(two.result).toEqual(one.result);
  });

  it('refuses a sentence the model wrote, and says so on the run', async () => {
    const adapter = stubAdapter([{ kind: 'text', text: 'The ground has stayed dry for a week.' }]);
    const outcome = await createWeatherClauseWriter({ registry: registry(), adapter, now }).write(
      REQUEST,
    );
    expect(outcome.result.ok).toBe(false);
    expect(outcome.run.degraded_reason).toContain('names 0 numbers');
  });

  it('spends no call on a job with nothing to choose between', async () => {
    const adapter = stubAdapter([{ kind: 'text', text: '1' }]);
    const outcome = await createWeatherClauseWriter({ registry: registry(), adapter, now }).write({
      ...REQUEST,
      offered_clauses: [],
    });
    expect(adapter.requests).toHaveLength(0);
    expect(outcome.run.degraded_reason).toContain('fewer than 2 sentences');
  });

  it('spends no call on a job whose only sentence is the one it already has', async () => {
    // One sentence is not a choice: the answer is `offered[0]`, which is the
    // template's own curated fallback, which is the sentence a task carries
    // when no call is made at all. Paying a model to confirm it is waste, and
    // `agent_runs` is the whole cost model.
    const adapter = stubAdapter([{ kind: 'text', text: '1' }]);
    const outcome = await createWeatherClauseWriter({ registry: registry(), adapter, now }).write({
      ...REQUEST,
      offered_clauses: [FALLBACK],
    });
    expect(adapter.requests).toHaveLength(0);
    expect(outcome.result.ok).toBe(false);
    expect(outcome.run.degraded_reason).toContain('fewer than 2 sentences');
  });

  it('names no model on a row for a call it never made', async () => {
    // The row an operator reads has to be a fact. Nothing was routed and
    // nothing was called, so naming the model the router would have picked
    // would put a call in `agent_runs` that nobody made, and `output_rejected`
    // would say a model answered when none did.
    const adapter = stubAdapter([{ kind: 'text', text: '1' }]);
    const outcome = await createWeatherClauseWriter({ registry: registry(), adapter, now }).write({
      ...REQUEST,
      offered_clauses: [FALLBACK],
    });
    expect(outcome.run.model_id).toBeNull();
    expect(outcome.run.provider_id).toBeNull();
    expect(outcome.run.capability_tier).toBeNull();
    expect(outcome.run.cost_usd).toBeNull();
    expect(outcome.result.ok).toBe(false);
    if (!outcome.result.ok) {
      expect(outcome.result.error.model_id).toBeNull();
      expect(outcome.result.error.kind).not.toBe('output_rejected');
    }
  });

  it('spends a call as soon as there is a second sentence to weigh', async () => {
    const adapter = stubAdapter([{ kind: 'text', text: '2' }]);
    const outcome = await createWeatherClauseWriter({ registry: registry(), adapter, now }).write(
      REQUEST,
    );
    expect(adapter.requests).toHaveLength(1);
    expect(outcome.result).toEqual({ ok: true, value: PROVEN });
  });
});
