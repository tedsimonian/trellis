import type { AgentOutcome, AgentRunRecord, WeatherClauseRequest } from '@trellis/agent';
import type {
  Exposure,
  ForecastDay,
  ForecastReading,
  FrostAnsweredDay,
  FrostUnansweredDay,
  TaskCandidate,
  UnitPreferences,
} from '@trellis/domain';
import { err, ok, readForecast } from '@trellis/domain';
import { TEMPLATES_BY_ID, synthesise } from '@trellis/task-engine';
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

/**
 * The garden's own calendar day every pass below stands on.
 *
 * The same day every fixture window opens on, so the stretch a sentence names
 * is the window itself unless a case says otherwise.
 */
const TODAY = '2027-04-14';

/** The sentence a job is offered when the forecast bears nothing else out. */
function fallbackOf(templateId: string): string {
  const clause = TEMPLATES_BY_ID.get(templateId)?.fallback_clauses['connective_weather_clause'];
  if (clause === undefined) throw new Error(`${templateId} declares no fallback clause.`);
  return clause;
}

/** The sowing template most cases here use, and its own curated sentence. */
const FALLBACK = fallbackOf('sow.direct.open_window_unread');

/** The slots the watering template requires, so a headline can be written at all. */
const SLOTS = {
  plant_name: 'lettuce',
  container_label: 'the raised bed',
  water_depth: 10,
  water_per_area: 10,
  rain_depth: 2,
};

/**
 * A watering job whose window is the one day its family's bounds allow.
 *
 * `WINDOW_BOUNDS_BY_FAMILY['water.outdoor']` runs from 24 to 36 hours and
 * `pushWater` asks for one day, so the shared fixture's week-long window is not
 * a window this family ever gets. The length matters here in a way it does not
 * elsewhere in the pipeline, and it settles two different questions: a sentence
 * naming the whole window is withheld unless the forecast reached every day of
 * it, and a sentence written as a stretch of days is withheld outright from a
 * window that has one day in it. Both sentences that argue for a watering are
 * written that way, so this is the fixture for a job that is asked nothing.
 */
function watering(overrides: Partial<TaskCandidate> = {}) {
  return candidate({
    slot_values: SLOTS,
    window_start: new Date('2027-04-14T00:00:00Z'),
    window_end: new Date('2027-04-15T00:00:00Z'),
    ...overrides,
  });
}

/**
 * A direct sowing, which is the family a sentence about coming rain argues for.
 *
 * Its window runs from 14 to 16 April, which is the 14th and the 15th, and that
 * is what makes it the fixture for every case here that needs a real offer to
 * look at: a sowing window is seven to twenty-one days, so a sentence written
 * as a stretch of days is one a window of this family can keep.
 */
function sowing(overrides: Partial<TaskCandidate> = {}) {
  return candidate({
    family: 'sow.direct',
    template_id: 'sow.direct.open_window_unread',
    slot_values: {
      plant_name: 'radish',
      container_label: 'the raised bed',
      sow_depth: 10,
      spacing: 25,
    },
    window_start: new Date('2027-04-14T00:00:00Z'),
    window_end: new Date('2027-04-16T00:00:00Z'),
    ...overrides,
  });
}

/** One day of the hardening-off run, whose window is the one day its family gets. */
function hardeningOff(templateId: string, overrides: Partial<TaskCandidate> = {}) {
  return candidate({
    family: 'harden_off',
    template_id: templateId,
    slot_values: {
      plant_name: 'basil',
      hardening_day: 2,
      hardening_days: 7,
      outdoor_hours: 2,
      planting_out_date: '2027-05-20',
    },
    window_start: new Date('2027-04-14T00:00:00Z'),
    window_end: new Date('2027-04-15T00:00:00Z'),
    ...overrides,
  });
}

/** One forecast day inside the fixture candidate's window, with its night answered. */
function day(date: string, overrides: Partial<FrostAnsweredDay> = {}): FrostAnsweredDay {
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
    temperature_min_source: 'multi_model_median',
    temperature_max_source: 'multi_model_median',
    frost_probability: 0,
    frost_band: 'none',
    frost_probability_resolution: 'ensemble',
    frost_member_count: 30,
    ...overrides,
  };
}

/** The same day with nobody behind its night, which is what a silent model leaves. */
function dayNobodyAnsweredFor(date: string): FrostUnansweredDay {
  return {
    ...day(date),
    temperature_min_source: 'aggregate',
    temperature_max_source: 'aggregate',
    frost_probability: null,
    frost_band: null,
    frost_member_count: 0,
  };
}

/** A forecast holding whatever days a case gives it. */
function forecast(days: readonly ForecastDay[]): ForecastReading {
  return readForecast({
    cell_key: '44.98_-93.27',
    latitude: 44.98,
    longitude: -93.27,
    timezone: 'America/Chicago',
    issued_at: '2027-04-14T06:00:00Z',
    provenance: 'a test',
    days: [...days],
  });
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

/**
 * What one pass asked about one candidate, or null where it asked nothing.
 *
 * Null is the ordinary answer for a job the gates left with its own curated
 * sentence alone: there is nothing to choose between, so the pass never reaches
 * the writer at all.
 */
async function askedAbout(
  job: TaskCandidate,
  days: readonly ForecastDay[],
  exposure: Exposure = 'outdoor',
  today: string = TODAY,
): Promise<WeatherClauseRequest | null> {
  const writer = writerThat({
    result: err({ kind: 'call_failed', reason: 'no', model_id: 'v/model' }),
    run: run('no'),
  });
  await writeClauses(writer, [job], {
    forecast: forecast(days),
    today,
    exposure,
    units: UNITS,
  });
  return writer.asked[0] ?? null;
}

/** The sentences one pass offered, which is empty where it asked about nothing. */
async function offeredFor(
  job: TaskCandidate,
  days: readonly ForecastDay[],
  exposure: Exposure = 'outdoor',
  today: string = TODAY,
): Promise<readonly string[]> {
  return (await askedAbout(job, days, exposure, today))?.offered_clauses ?? [];
}

/** The sentences the fixture sowing job offered over these days. */
async function offeredOver(days: readonly ForecastDay[]): Promise<readonly string[]> {
  return offeredFor(sowing(), days);
}

/** Both days of the fixture sowing's window, with nothing remarkable in either. */
const SETTLED = [day('2027-04-14'), day('2027-04-15')];

const NO_RAIN = 'No rain at all is forecast between now and the last day to do this.';
const RAIN_COMING = 'Rain is forecast before the last day to do this.';
const NO_FROST = 'No frost is in the forecast between now and the last day to do this.';

describe('the sentences a job offers the model', () => {
  it("leads with the template's own curated sentence, which is always apt", async () => {
    const offered = await offeredOver(SETTLED);
    expect(offered[0]).toBe(FALLBACK);
  });

  it('never offers a frost-free window on a window the forecast holds frost in', async () => {
    // The defect this pass was built to close, in the shape it survives in. A
    // model writing its own sentence could say no frost was coming and pass
    // every check there was, because that sentence carries no digit, no folk
    // measure and no unit. It cannot be said now because it is not on the list.
    //
    // Rain on the first day either way, so the model really is asked and really
    // does have a second sentence to weigh in both halves of this.
    const frosty = await offeredOver([
      day('2027-04-14', { precipitation_mm: 3 }),
      day('2027-04-15', { frost_band: 'watch' }),
    ]);
    expect(frosty).toContain(RAIN_COMING);
    expect(frosty).not.toContain(NO_FROST);

    const mild = await offeredOver([day('2027-04-14', { precipitation_mm: 3 }), day('2027-04-15')]);
    expect(mild).toContain(NO_FROST);
  });

  it('never offers a frost-free window over a night nobody answered for', async () => {
    // The other way a sentence a gardener reads can say more than the forecast
    // does. A night none of the national models gave a minimum temperature for
    // keeps its row, so the window is covered whole and the offer is built; the
    // band on that row is absent rather than 'none', and reading the absence as
    // an answer would put "No frost is in the forecast" on a card about a night
    // nothing was forecast for. Rain on the first day either way, so the model
    // is really asked in both halves.
    const silent = await offeredOver([
      day('2027-04-14', { precipitation_mm: 3 }),
      dayNobodyAnsweredFor('2027-04-15'),
    ]);
    expect(silent).toContain(RAIN_COMING);
    expect(silent).not.toContain(NO_FROST);

    const answered = await offeredOver([
      day('2027-04-14', { precipitation_mm: 3 }),
      day('2027-04-15'),
    ]);
    expect(answered).toContain(NO_FROST);
  });

  it("reads only the days the job's own window covers", async () => {
    const offered = await offeredOver([
      day('2027-04-14'),
      day('2027-04-15'),
      day('2027-05-02', { frost_band: 'watch' }),
    ]);
    expect(offered).toContain(NO_FROST);
  });

  it('asks nothing where the forecast does not reach the window', async () => {
    // Nothing is established by absence. A window the forecast has no day
    // inside carries no statement at all, rather than every statement that is
    // vacuously true of no days, so the curated sentence stands alone and there
    // is nothing left to choose between.
    expect(await askedAbout(sowing(), [day('2027-05-02')])).toBeNull();
  });
});

describe('the day a window ends on', () => {
  it('never reads the day after the last day the job can be done on', async () => {
    // A window end is the exclusive midnight that starts the day after the last
    // usable day, so reading it as a date added a day the gardener is never
    // told about to the run of days the sentence is proved over. This job's
    // window closes at midnight on 16 April, so the 14th and the 15th are the
    // whole of it and a frost on the 16th says nothing about it.
    const offered = await offeredOver([
      day('2027-04-14'),
      day('2027-04-15'),
      day('2027-04-16', { frost_band: 'watch' }),
    ]);
    expect(offered).toContain(NO_FROST);
  });

  it('still reads the last day the job can be done on', async () => {
    const threeDays = sowing({ window_end: new Date('2027-04-17T00:00:00Z') });
    const offered = await offeredFor(threeDays, [
      day('2027-04-14', { precipitation_mm: 3 }),
      day('2027-04-15'),
      day('2027-04-16', { frost_band: 'watch' }),
    ]);
    expect(offered).toContain(RAIN_COMING);
    expect(offered).not.toContain(NO_FROST);
  });
});

describe('a window the forecast stopped short of', () => {
  it('withholds a sentence naming the whole window', async () => {
    // The window runs to 19 April and the forecast stops on the 16th, so "no
    // frost between now and the last day" would be asserted about three days
    // the source of truth never published.
    const longWindow = sowing({ window_end: new Date('2027-04-20T00:00:00Z') });
    expect(
      await askedAbout(longWindow, [day('2027-04-14'), day('2027-04-15'), day('2027-04-16')]),
    ).toBeNull();
  });

  it('withholds it for a gap inside the forecast as well as for one at the end', async () => {
    const threeDays = sowing({ window_end: new Date('2027-04-17T00:00:00Z') });
    expect(await askedAbout(threeDays, [day('2027-04-14'), day('2027-04-16')])).toBeNull();
  });

  it('offers it once the forecast reaches every day of the window', async () => {
    const threeDays = sowing({ window_end: new Date('2027-04-17T00:00:00Z') });
    const offered = await offeredFor(threeDays, [
      day('2027-04-14'),
      day('2027-04-15'),
      day('2027-04-16'),
    ]);
    expect(offered).toContain(NO_FROST);
  });
});

describe('a window that opens after the day the pass stands on', () => {
  /**
   * A sowing whose calendar band opens on 17 April and shuts after the 19th.
   *
   * `pushSowDirect` starts a sowing window on the day its band opens where that
   * is still ahead, and `sowDirectHold` releases the card up to
   * `SOWING_LOOKAHEAD_DAYS` before it, so a released sowing whose window sits
   * wholly in the future is the ordinary shape of one rather than a corner.
   */
  function opensOnTheSeventeenth() {
    return sowing({
      window_start: new Date('2027-04-17T00:00:00Z'),
      window_end: new Date('2027-04-20T00:00:00Z'),
    });
  }

  /** The seven days a live forecast reaches, with a frost on whichever are named. */
  function theWeek(frosty: readonly string[]): readonly ForecastDay[] {
    return [
      '2027-04-14',
      '2027-04-15',
      '2027-04-16',
      '2027-04-17',
      '2027-04-18',
      '2027-04-19',
      '2027-04-20',
    ].map((date) => day(date, frosty.includes(date) ? { frost_band: 'watch' } : {}));
  }

  it('never says no frost is coming over a night before the window opens', async () => {
    // The window is the 17th to the 19th and the forecast holds a frost on the
    // 15th. Read off the window alone all three days are clear, the forecast
    // covers every one of them, and "No frost is in the forecast between now
    // and the last day to do this." was offered on a pass whose own tomorrow
    // carried a frost. The sentence says "between now", so now is where the
    // proof starts.
    const offered = await offeredFor(opensOnTheSeventeenth(), theWeek(['2027-04-15']));
    expect(offered).not.toContain(NO_FROST);
  });

  it('still says it where every night from today to the last day is clear', async () => {
    const offered = await offeredFor(opensOnTheSeventeenth(), theWeek([]));
    expect(offered).toContain(NO_FROST);
  });

  it('asks nothing where the forecast starts inside the window', async () => {
    // Coverage is counted over the stretch the sentence names, so a forecast
    // reaching every day of the window and none of the days in front of it
    // leaves those nights unread and the sentence unproved.
    const fromTheSeventeenth = ['2027-04-17', '2027-04-18', '2027-04-19'].map((date) => day(date));
    expect(await askedAbout(opensOnTheSeventeenth(), fromTheSeventeenth)).toBeNull();
  });
});

describe('a window that is a single day', () => {
  it('asks nothing at all about a watering, whatever the forecast says', async () => {
    // Every watering window is exactly today, and both sentences that argue for
    // a watering are written as a stretch between now and the last day to do
    // the job. So the curated sentence stands alone, the floor refuses the
    // offer before anything is routed, and no call is made.
    const dry = [day('2027-04-14', { reference_evapotranspiration_mm: 9 })];
    expect(await askedAbout(watering(), dry)).toBeNull();
  });

  it('leaves the gardener the rainfall figure rather than a claim about tomorrow', async () => {
    // Why withholding is the answer here and narrowing the wording was not this
    // pass's to do. The curated sentence carries `{rain_depth}`, so a gardener
    // on a day the forecast holds 6 mm for tomorrow reads the figure the
    // forecast published. "No rain at all is forecast between now and the last
    // day to do this." would have taken that figure off the card and put a
    // sentence their own next day contradicts in its place.
    const tomorrowIsWet = [day('2027-04-14'), day('2027-04-15', { precipitation_mm: 6 })];
    const job = watering();
    expect(await askedAbout(job, tomorrowIsWet)).toBeNull();
    expect(synthesise(job, job.window_start, UNITS).instructions).toContain('Only 2 mm of rain');
  });

  it('still asks about a sowing released ahead of a band one day long', async () => {
    // The window is the 17th alone, which is a calendar band one day long, and
    // the card is released on the 14th because a sowing is released up to
    // `SOWING_LOOKAHEAD_DAYS` ahead of its band. The sentence says "between now
    // and the last day to do this", so it speaks for the 14th through the 17th,
    // and the forecast reaches all four. There is a run of days for it to be
    // about, and the gate that counts them reads that run rather than the
    // window: read off the window this job was asked nothing at all, and a
    // sentence true of every day it names was withheld.
    const aheadOfTheBand = sowing({
      window_start: new Date('2027-04-17T00:00:00Z'),
      window_end: new Date('2027-04-18T00:00:00Z'),
    });
    const fourClearDays = ['2027-04-14', '2027-04-15', '2027-04-16', '2027-04-17'].map((date) =>
      day(date),
    );
    expect(await offeredFor(aheadOfTheBand, fourClearDays)).toContain(NO_FROST);
  });

  it('asks nothing about the overnight hardening day either', async () => {
    // The one step of the run any statement argues for, and its window is the
    // single day `WINDOW_BOUNDS_BY_FAMILY.harden_off` allows it.
    expect(await askedAbout(hardeningOff('harden_off.overnight'), [day('2027-04-14')])).toBeNull();
  });
});

describe('the day a sentence about coming rain leaves out', () => {
  /** A sowing whose window closes at midnight on 17 April, so the 16th is its last day. */
  function threeDays() {
    return sowing({ window_end: new Date('2027-04-17T00:00:00Z') });
  }

  it('never reads rain on the last usable day as rain before it', async () => {
    // `before` reads exclusively, which this repository settled on 22 August
    // 2026 in `2026-08-22-a-weather-deadline-that-reads-inclusively.md` and the
    // app acted on. The 16th is the day the job has to be done by, so rain on
    // it is the deadline day's own weather rather than weather before it.
    //
    // The window is frost free, so a real offer is still made and the sentence
    // that would have been false is simply absent from it.
    const offered = await offeredFor(threeDays(), [
      day('2027-04-14'),
      day('2027-04-15'),
      day('2027-04-16', { precipitation_mm: 5 }),
    ]);
    expect(offered).toContain(NO_FROST);
    expect(offered).not.toContain(RAIN_COMING);
  });

  it('reads rain on any earlier day of the same window', async () => {
    const offered = await offeredFor(threeDays(), [
      day('2027-04-14'),
      day('2027-04-15', { precipitation_mm: 5 }),
      day('2027-04-16'),
    ]);
    expect(offered).toContain(RAIN_COMING);
  });

  it('asks nothing about a one-day sowing window, which holds no day before its last', async () => {
    // `windowWithinBand` trims a sowing window at the tail of its calendar
    // band, and the measurement records ten of those across the ten fixture
    // gardens. On such a window the last day to do the job is today and there
    // is no day before it, so neither sentence that argues for a sowing can be
    // said and the curated one stands alone.
    const oneDay = sowing({ window_end: new Date('2027-04-15T00:00:00Z') });
    expect(await askedAbout(oneDay, [day('2027-04-14', { precipitation_mm: 5 })])).toBeNull();
  });
});

describe('where the job is carried out', () => {
  const SOWING_DAYS = [day('2027-04-14', { precipitation_mm: 4 }), day('2027-04-15')];

  it('offers a sowing in the open the sentence about coming rain', async () => {
    const offered = await offeredFor(sowing(), SOWING_DAYS, 'outdoor');
    expect(offered).toContain(RAIN_COMING);
  });

  it('withholds it from the same sowing into a bed under glass', async () => {
    // No rain lands in a greenhouse, so the garden's own rain is not a reason
    // to sow the bed beside the bench however true it is outside.
    const offered = await offeredFor(sowing(), SOWING_DAYS, 'greenhouse');
    expect(offered).not.toContain(RAIN_COMING);
  });

  it('still offers that sowing the sentence about the night', async () => {
    const offered = await offeredFor(sowing(), SOWING_DAYS, 'greenhouse');
    expect(offered).toContain(NO_FROST);
  });

  it('asks nothing at all about a sowing under cover', async () => {
    // `sow.indoor.open_window` declares no writable slot now, because no
    // statement in the catalogue could ever be true of a tray under a roof. So
    // the pass does not reach the writer for it and spends no call; the
    // gardener reads the template's own sentence, which is what they read
    // before and after.
    const indoors = sowing({
      family: 'sow.indoor',
      template_id: 'sow.indoor.open_window',
      slot_values: { plant_name: 'basil', sow_depth: 5, weeks_to_planting_out: 6 },
    });
    const writer = writerThat({
      result: err({ kind: 'call_failed', reason: 'no', model_id: 'v/model' }),
      run: run('no'),
    });
    const outcome = await writeClauses(writer, [indoors], {
      forecast: forecast(SOWING_DAYS),
      today: TODAY,
      exposure: 'outdoor',
      units: UNITS,
    });
    expect(writer.asked).toHaveLength(0);
    expect(outcome.runs).toHaveLength(0);
  });

  it('still writes that sowing its own curated sentence', () => {
    // The slot went and the sentence did not. `clauseSlots` reads a template's
    // curated clause whether or not a model may replace it, so the instructions
    // read exactly as they did.
    const indoors = sowing({
      family: 'sow.indoor',
      template_id: 'sow.indoor.open_window',
      slot_values: { plant_name: 'basil', sow_depth: 5, weeks_to_planting_out: 6 },
    });
    const task = synthesise(indoors, indoors.window_start, UNITS);
    expect(task.instructions).toContain(fallbackOf('sow.indoor.open_window'));
  });

  it('asks nothing about a hardening-off day that ends indoors', async () => {
    // Three of the four steps bring the plants back in, so a frost-free night
    // is not the reason for any of them. The fourth is refused by its own
    // one-day stretch instead, which the block above holds.
    const sheltered = hardeningOff('harden_off.sheltered');
    expect(await askedAbout(sheltered, [day('2027-04-14')])).toBeNull();
  });

  it('still writes a daytime hardening day its own curated sentence', () => {
    // The three daytime steps keep the writable slot as a hook and are offered
    // nothing today, so what a gardener reads at the top of the card is the
    // template's own sentence, which is what they read either way.
    const sheltered = hardeningOff('harden_off.sheltered');
    const task = synthesise(sheltered, sheltered.window_start, UNITS);
    expect(task.instructions).toContain('Day 2 of the run, and a little longer than yesterday.');
  });
});

describe('a sentence that argues against the job', () => {
  it('is never offered to the job it argues against', async () => {
    // Nothing is going to water a seed in, which is a reason to put a sowing
    // off rather than to bring it forward. The only thing that used to stand
    // between that sentence and the top of the card was a line in the system
    // prompt asking the model not to pick it.
    //
    // The window below is frost free as well as dry, so the model really is
    // asked and really does have a choice. The sentence that argues against the
    // job is simply not one of the options.
    const offered = await offeredOver(SETTLED);
    expect(offered).toContain(NO_FROST);
    expect(offered).not.toContain(NO_RAIN);
  });
});

describe('what reaches the candidate', () => {
  it('writes the chosen sentence onto the candidate', async () => {
    const writer = writerThat({ result: ok(NO_FROST), run: run(null) });
    const outcome = await writeClauses(writer, [sowing()], {
      forecast: forecast(SETTLED),
      today: TODAY,
      exposure: 'outdoor',
      units: UNITS,
    });
    expect(outcome.candidates[0]?.slot_values['connective_weather_clause']).toBe(NO_FROST);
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
    const outcome = await writeClauses(writer, [sowing()], {
      forecast: forecast(SETTLED),
      today: TODAY,
      exposure: 'outdoor',
      units: UNITS,
    });
    expect(outcome.candidates[0]?.slot_values['connective_weather_clause']).toBeUndefined();
    expect(outcome.runs[0]?.degraded_reason).toBe('the answer names 0 numbers');
  });
});

describe('what the ledger records', () => {
  it('leaves no run row for a job it never asked about', async () => {
    // The row a refusal used to leave named the model the router had just
    // picked, on a pass in which no model was called at all. `agent_runs` is
    // the whole cost model, so a row for a call nobody made is a cost that does
    // not exist, and the measurement puts this case at about a quarter of the
    // jobs that reach this seam.
    const writer = writerThat({ result: ok(NO_FROST), run: run(null) });
    const sheltered = hardeningOff('harden_off.sheltered');
    const outcome = await writeClauses(writer, [sheltered], {
      forecast: forecast([day('2027-04-14')]),
      today: TODAY,
      exposure: 'outdoor',
      units: UNITS,
    });
    expect(writer.asked).toHaveLength(0);
    expect(outcome.runs).toEqual([]);
    expect(outcome.candidates[0]?.slot_values['connective_weather_clause']).toBeUndefined();
  });

  it('still records one row for a job it did ask about', async () => {
    const writer = writerThat({ result: ok(NO_FROST), run: run(null) });
    const outcome = await writeClauses(writer, [sowing()], {
      forecast: forecast(SETTLED),
      today: TODAY,
      exposure: 'outdoor',
      units: UNITS,
    });
    expect(writer.asked).toHaveLength(1);
    expect(outcome.runs).toHaveLength(1);
  });
});
