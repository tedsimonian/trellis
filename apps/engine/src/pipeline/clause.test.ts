import type { AgentOutcome, AgentRunRecord, WeatherClauseRequest } from '@trellis/agent';
import type { Forecast, ForecastDay, UnitPreferences } from '@trellis/domain';
import { err, ok } from '@trellis/domain';
import { TEMPLATES_BY_ID } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { candidate } from './fixtures.test-helper.js';
import { writeClauses } from './clause.js';

/**
 * What the model is offered, and what a gardener ends up reading.
 *
 * The clause is the one string a model has any say over, and until this pass
 * offered sentences rather than inviting one the model could assert anything
 * about the weather that carried no digit, no folk measure and no unit.
 */

const UNITS: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** The watering template every candidate here uses, and its own curated sentence. */
const FALLBACK =
  TEMPLATES_BY_ID.get('water.outdoor.dry_spell')?.fallback_clauses['connective_weather_clause'];

/** The slots the watering template requires, so a headline can be written at all. */
const SLOTS = {
  plant_name: 'lettuce',
  container_label: 'the raised bed',
  water_depth: 10,
  water_per_area: 10,
  rain_depth: 2,
};

/** The fixture candidate, carrying the slots its own template declares. */
function watering() {
  return candidate({ slot_values: SLOTS });
}

/** One forecast day inside the fixture candidate's window. */
function day(date: string, overrides: Partial<ForecastDay> = {}): ForecastDay {
  return {
    date,
    temperature_min_c: 7,
    temperature_max_c: 17,
    precipitation_mm: 0,
    precipitation_probability: 0,
    soil_temperature_c: 9,
    sunshine_fraction: 0.5,
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: 0,
    frost_band: 'none',
    frost_probability_resolution: 'ensemble',
    frost_member_count: 30,
    ...overrides,
  };
}

/** A forecast holding whatever days a case gives it. */
function forecast(days: readonly ForecastDay[]): Forecast {
  return {
    cell_key: '44.98_-93.27',
    latitude: 44.98,
    longitude: -93.27,
    timezone: 'America/Chicago',
    issued_at: '2027-04-14T06:00:00Z',
    provenance: 'a test',
    days: [...days],
  };
}

/** The run row a stub reports, whichever way the call went. */
function run(degradedReason: string | null): AgentRunRecord {
  return {
    purpose: 'synthesis.weather_clause',
    provider_id: null,
    model_id: null,
    capability_tier: null,
    key_owner: 'platform',
    input_tokens: null,
    cache_read_tokens: null,
    output_tokens: null,
    cost_usd: null,
    price_snapshot: null,
    verdict_counts: null,
    degraded_reason: degradedReason,
    started_at: new Date('2027-04-14T06:00:00Z'),
    finished_at: new Date('2027-04-14T06:00:00Z'),
  };
}

/** A writer that records what it was offered and answers however a case says. */
function writerThat(answer: AgentOutcome<string>) {
  const asked: WeatherClauseRequest[] = [];
  return {
    asked,
    write: async (request: WeatherClauseRequest): Promise<AgentOutcome<string>> => {
      asked.push(request);
      return Promise.resolve(answer);
    },
  };
}

/** The sentences one pass offered, for the one candidate it asked about. */
async function offeredOver(days: readonly ForecastDay[]): Promise<readonly string[]> {
  const writer = writerThat({
    result: err({ kind: 'call_failed', reason: 'no', model_id: 'v/model' }),
    run: run('no'),
  });
  await writeClauses(writer, [watering()], forecast(days), UNITS);
  return writer.asked[0]?.offered_clauses ?? [];
}

describe('the sentences a job offers the model', () => {
  it("leads with the template's own curated sentence, which is always apt", async () => {
    const offered = await offeredOver([day('2027-04-15'), day('2027-04-16')]);
    expect(offered[0]).toBe(FALLBACK);
  });

  it('never offers a dry week on a week the forecast recorded rain', async () => {
    // The defect this pass was built to close. A model writing its own sentence
    // could say the ground had stayed dry and pass every check there was,
    // because that sentence carries no digit, no folk measure and no unit. It
    // cannot be said now because it is not on the list.
    const wet = await offeredOver([day('2027-04-15', { precipitation_mm: 6 }), day('2027-04-16')]);
    expect(wet).toContain('Rain is forecast before the last day to do this.');
    expect(wet).not.toContain(
      'No rain at all is forecast between now and the last day to do this.',
    );

    const dry = await offeredOver([day('2027-04-15'), day('2027-04-16')]);
    expect(dry).toContain('No rain at all is forecast between now and the last day to do this.');
  });

  it("reads only the days the job's own window covers", async () => {
    // The window the fixture candidate carries opens on 14 April and closes on
    // 20 April, so a wet day in May says nothing about this job.
    const offered = await offeredOver([
      day('2027-04-15'),
      day('2027-05-02', { precipitation_mm: 9 }),
    ]);
    expect(offered).toContain(
      'No rain at all is forecast between now and the last day to do this.',
    );
  });

  it('offers the curated sentence alone where the forecast does not reach the window', async () => {
    // Nothing is established by absence. A window the forecast has no day
    // inside carries no statement at all, rather than every statement that is
    // vacuously true of no days.
    const offered = await offeredOver([day('2027-05-02')]);
    expect(offered).toEqual([FALLBACK]);
  });
});

describe('what reaches the candidate', () => {
  it('writes the chosen sentence onto the candidate', async () => {
    const chosen = 'No rain at all is forecast between now and the last day to do this.';
    const writer = writerThat({ result: ok(chosen), run: run(null) });
    const outcome = await writeClauses(writer, [watering()], forecast([day('2027-04-15')]), UNITS);
    expect(outcome.candidates[0]?.slot_values['connective_weather_clause']).toBe(chosen);
  });

  it('leaves the curated sentence in place when the choice was refused', async () => {
    // `clauseSlots` falls back to the template's own clause where the candidate
    // carries none, so a refusal costs flatter copy and never a missing task.
    const writer = writerThat({
      result: err({
        kind: 'output_rejected',
        reason: 'the answer names 0 numbers',
        model_id: 'v/model',
      }),
      run: run('the answer names 0 numbers'),
    });
    const outcome = await writeClauses(writer, [watering()], forecast([day('2027-04-15')]), UNITS);
    expect(outcome.candidates[0]?.slot_values['connective_weather_clause']).toBeUndefined();
    expect(outcome.runs[0]?.degraded_reason).toBe('the answer names 0 numbers');
  });
});
