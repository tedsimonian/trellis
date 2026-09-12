import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { CROP_DIR } from '@trellis/config';
import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  lastUsableDate,
  parseIsoDate,
  type ClimateCell,
  type Forecast,
  type ForecastDay,
  type FrostUnansweredDay,
  type GardenSpace,
  type Planting,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';
import { generateCandidates } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { cancelledLines } from '../copy.js';
import { calendarDayIn } from '../timezone.js';
import { CELL_KEY, answeredDay, space, task } from './fixtures.test-helper.js';
import { cancellationsToFile, revalidate, type Cancellation } from './revalidate.js';

/**
 * What the book says about a card the pass took back, which is a claim.
 *
 * A cancellation entry is the gardener's own record of why a job left their
 * plan, written once into an append-only diary. Three things have to hold of it.
 *
 * There has to be a card to take back at all. A pass that has no answer about
 * the night a card names has learned nothing about that card, and silence is
 * never grounds for taking back a warning the gardener was already given.
 *
 * It has to be about this card. The generator files one hold per night its frost
 * walk passes over, so the reason is chosen by the night the card was about
 * rather than by whichever hold names the same plant first.
 *
 * And it has to be the gardener's own sentence. A hold's `reason` is written for
 * a log: it is free to name a model, a cell and a date, and until 12 September
 * 2026 it landed in the book verbatim, so a gardener reading why their frost
 * card went was told which national models had answered for their garden. The
 * gardener's half is `said`, the log's half is filed as the event's `detail`,
 * and nothing joins them back up.
 *
 * Everything below runs the real rules: the real curated records, the real
 * climate cell, the generator itself, the withdrawal judgement, and the same
 * `cancelledLines` and `cancellationsToFile` the pass writes with.
 */

/** The garden's own day every pass below runs on, and the first forecast row. */
const PASS_DAY = '2027-04-15';

/** The night the open frost card is about, which is the night after the pass. */
const THE_CARD_NIGHT = '2027-04-16';

/** A night two out, which is the trace the finding was reported against. */
const TWO_NIGHTS_OUT = '2027-04-17';

/** The zone the fixture garden stands in, which is what its own day is read in. */
const ZONE = 'America/Chicago';

/** Five in the garden's own morning, which is when the daily cron plans it. */
const PASS_AT = new Date('2027-04-15T10:00:00Z');

/** The gardener reading the scale the figures are stored in. */
const CELSIUS: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** What the diary says where the rule that declined wrote nothing of its own. */
const UNSTATED_REASON = 'the weather that justified it has changed';

/** What a rule with something of its own for the gardener writes about a silent night. */
const NOTHING_SAID_ABOUT_TONIGHT = 'nothing said whether tonight would be frosty';

/**
 * The words a diary entry may never carry, because they are about our sourcing.
 *
 * The one rule these tests exist for, and it is not a rule about one sentence:
 * anything that tells a gardener where this product gets its information belongs
 * in the log beside the reading, and the Open-Meteo credit a licence asks for on
 * the Account screen is the single exception in the product.
 */
const SOURCING_WORDS: readonly string[] = ['model', 'Open-Meteo', 'aggregate', 'forecast row'];

/** The seven dates the forecast covers, opening on the pass's own day. */
const APRIL_DATES: readonly string[] = [
  PASS_DAY,
  THE_CARD_NIGHT,
  TWO_NIGHTS_OUT,
  '2027-04-18',
  '2027-04-19',
  '2027-04-20',
  '2027-04-21',
];

/**
 * An ordinary April day with no national model behind its minimum.
 *
 * The row keeps its place and says nobody answered, which is what makes a rule
 * hold for it rather than pass over it: there is no probability to raise a card
 * from and none to rule one out either.
 */
function nightNobodyAnsweredFor(date: string): FrostUnansweredDay {
  return {
    ...answeredDay(date),
    temperature_min_source: 'aggregate',
    temperature_max_source: 'aggregate',
    frost_probability: null,
    frost_band: null,
    frost_member_count: 0,
  };
}

/** The week, with the silent night standing wherever a test puts it. */
function weekSilentOn(silent: string, from: readonly string[] = APRIL_DATES): Forecast {
  const days: ForecastDay[] = from.map((date) =>
    date === silent ? nightNobodyAnsweredFor(date) : answeredDay(date),
  );
  return {
    cell_key: CELL_KEY,
    latitude: 44.98,
    longitude: -93.26,
    timezone: ZONE,
    issued_at: `${PASS_DAY}T00:00:00.000Z`,
    provenance: 'Test fixture.',
    days,
  };
}

/** The catalogue and the measured cell, read once for the file. */
let world: Promise<{ crops: ReadonlyMap<string, CropRecord>; climate: ClimateCell }> | null = null;

/** The curated records and the garden's own climate cell, both as committed. */
async function realWorld(): Promise<{
  crops: ReadonlyMap<string, CropRecord>;
  climate: ClimateCell;
}> {
  world ??= (async () => {
    const { records } = await loadCropRecords(CROP_DIR);
    const cells = await loadClimateCells();
    const climate = cells.get(climateCellKey(44.98, -93.26));
    if (climate === undefined) throw new Error('No climate cell for the fixture garden.');
    return { crops: indexCropsBySlug(records), climate };
  })();
  return world;
}

/** What one withdrawal is filed under, as the pass would write both halves. */
interface Filed {
  /** The gardener's own sentence, as `cancelledLines` puts it in the book. */
  readonly note: string;
  /** The generator's own, as the event log carries it. */
  readonly detail: string;
}

/** One pass over one garden, run the way `runSpacePass` runs it. */
async function passOver(
  garden: GardenSpace,
  forecast: Forecast,
  on: string,
  at: Date,
): Promise<GeneratorOutput> {
  const { crops, climate } = await realWorld();
  return generateCandidates({
    at,
    today: on,
    units: CELSIUS,
    space: garden,
    crops,
    climate,
    forecast,
    minutesAWeek: null,
    openTasks: [],
    unanswered: [],
    releasedToday: 0,
    releasedThisWeek: 0,
  });
}

/** What the generator hands the pass, which is what both judgements are made on. */
type GeneratorOutput = ReturnType<typeof generateCandidates>;

/**
 * What the pass would really write against one open card, and nothing else.
 *
 * `cancellationsToFile` is the last gate before `cancelAll`, so an empty answer
 * here is the whole claim that no diary entry is written: nothing downstream
 * files one from anywhere else.
 */
async function filedAgainst(
  garden: GardenSpace,
  forecast: Forecast,
  card: Task,
  on: string,
  at: Date,
): Promise<readonly Cancellation[]> {
  const { candidates, held } = await passOver(garden, forecast, on, at);
  const proposed = revalidate(garden, [card], candidates, held, forecast, at, on);
  return cancellationsToFile(garden, proposed, []);
}

/** The two sentences one withdrawal is filed under, where one really is filed. */
async function withdrawalOf(
  garden: GardenSpace,
  forecast: Forecast,
  card: Task,
  on: string,
  at: Date,
): Promise<Filed> {
  const proposal = (await filedAgainst(garden, forecast, card, on, at))[0];
  if (proposal === undefined) throw new Error('The pass did not take the card back.');
  expect(proposal.statusReason).toBe('precondition_false');

  return {
    note: cancelledLines(card.headline, proposal.said).note,
    detail: proposal.detail,
  };
}

/**
 * The card an earlier pass raised about one night, still open this morning.
 *
 * Its window shuts at the end of that night, so `lastUsableDate` reads the night
 * itself, which is the one day the card is about.
 */
function frostCard(night: string): Task {
  return task({
    id: 'task-frost',
    template_id: 'frost.protect.cover',
    headline: 'Cover the cherry tomato',
    urgency: 4,
    window_start: new Date(`${PASS_DAY}T00:00:00Z`),
    // A frost window shuts at the UTC end of the frosty day, which is the
    // midnight that opens the day after it.
    window_end: addDays(parseIsoDate(night), 1),
  });
}

/** The frost pass, over the fixture garden the engine's other tests use. */
async function frostPass(silent: string, card: Task): Promise<Filed> {
  return withdrawalOf(space(), weekSilentOn(silent), card, PASS_DAY, PASS_AT);
}

describe('a frost card the pass takes back', () => {
  it('is not explained by a night it was never about', async () => {
    // The first trace: the card is about tomorrow night, no national model
    // answered for today, and tomorrow has thawed. The walk holds for today and
    // proposes nothing, so the card goes; taking the first hold against this
    // plant filed a sentence about today under a card about the night after it.
    expect(calendarDayIn(ZONE, PASS_AT)).toBe(PASS_DAY);
    expect(lastUsableDate(frostCard(THE_CARD_NIGHT))).toBe(THE_CARD_NIGHT);

    const filed = await frostPass(PASS_DAY, frostCard(THE_CARD_NIGHT));

    expect(filed.note).not.toContain(PASS_DAY);
    expect(filed.note).toBe(`${UNSTATED_REASON}.`);
  });

  it('keeps the log sentence about the wrong night out of the event too', async () => {
    // The same trace read on the other half of the split. Choosing by the card's
    // own night is one decision and it settles both sentences, so the event a
    // person debugging this opens does not name the wrong night either.
    const filed = await frostPass(PASS_DAY, frostCard(THE_CARD_NIGHT));

    expect(filed.detail).toBe(UNSTATED_REASON);
  });
});

/** The night the reviewer's own trace is about, which is two days past its pass. */
const THE_WARNED_NIGHT = '2027-04-18';

/** The morning the models go quiet about that night, which is the day before it. */
const THE_QUIET_MORNING = '2027-04-17';

/** Five in the garden's own morning of that day. */
const QUIET_MORNING_AT = new Date('2027-04-17T10:00:00Z');

/** The week that morning reads, opening on its own day. */
const QUIET_DATES: readonly string[] = [
  THE_QUIET_MORNING,
  THE_WARNED_NIGHT,
  '2027-04-19',
  '2027-04-20',
  '2027-04-21',
  '2027-04-22',
  '2027-04-23',
];

describe('a frost card the pass has no answer about', () => {
  it('keeps its warning, and nothing is filed or written about it', async () => {
    // The reviewer's own trace. The card was raised on 16 April, when every
    // national model put the night of the 18th in the high band. On the morning
    // of the 17th those models say nothing about the 18th while Open-Meteo's own
    // aggregate still answers, so the frost walk proposes nothing for that night,
    // by design: there is no probability left to raise a card from.
    //
    // Reading that absence as the frost having gone withdraws the one warning
    // this product interrupts a gardener for, on a night that may still kill the
    // bed, and leaves a permanent diary line saying nothing was said about it.
    // A night the pass has no answer about keeps its warning.
    const card = frostCard(THE_WARNED_NIGHT);
    expect(calendarDayIn(ZONE, QUIET_MORNING_AT)).toBe(THE_QUIET_MORNING);
    expect(lastUsableDate(card)).toBe(THE_WARNED_NIGHT);

    const { candidates } = await passOver(
      space(),
      weekSilentOn(THE_WARNED_NIGHT, QUIET_DATES),
      THE_QUIET_MORNING,
      QUIET_MORNING_AT,
    );
    const filed = await filedAgainst(
      space(),
      weekSilentOn(THE_WARNED_NIGHT, QUIET_DATES),
      card,
      THE_QUIET_MORNING,
      QUIET_MORNING_AT,
    );

    expect(candidates.filter((one) => one.family === 'frost.protect')).toStrictEqual([]);
    expect(filed).toStrictEqual([]);
  });

  it('goes where the night was answered and the frost really left the forecast', async () => {
    // The control, so the claim above is the guard holding rather than the
    // withdrawal judgement having gone blind. The same card over the same
    // morning, with every model answering for the night it names: the pass really
    // did have something to judge the card on, the night has thawed, and the card
    // goes under the product's own sentence.
    const filed = await withdrawalOf(
      space(),
      weekSilentOn('', QUIET_DATES),
      frostCard(THE_WARNED_NIGHT),
      THE_QUIET_MORNING,
      QUIET_MORNING_AT,
    );

    expect(filed.note).toBe(`${UNSTATED_REASON}.`);
  });
});

/** The day the hardening-off run below is standing on, which is inside it. */
const HARDENING_DAY = '2027-04-25';

/** Five in the garden's own morning of that day. */
const HARDENING_AT = new Date('2027-04-25T10:00:00Z');

/** The week the hardening pass reads, opening on its own day. */
const HARDENING_DATES: readonly string[] = [
  HARDENING_DAY,
  '2027-04-26',
  '2027-04-27',
  '2027-04-28',
  '2027-04-29',
  '2027-04-30',
  '2027-05-01',
];

/**
 * How many days of the run are behind this plant.
 *
 * Twelve of the fourteen a cherry tomato record states, so the next day is day
 * thirteen, which is the first of the two nights out. The overnight phase is the
 * one a frost answer is asked for, because a night out is the step that can undo
 * the whole run.
 */
const DAYS_OF_THE_RUN_DONE = 12;

/** The plant part way through its run, raised under cover and bought as a seedling. */
function halfHardened(containerId: string): Planting {
  return {
    id: 'planting-hardening',
    crop_slug: 'cherry-tomato',
    container_id: containerId,
    cultivar: undefined,
    quantity: 3,
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-04-10',
    started_on: '2027-04-10',
    last_watered_on: undefined,
    shade_up_until: undefined,
    planting_year_index: 1,
    hardening_off_days_done: DAYS_OF_THE_RUN_DONE,
    last_hardened_off_on: '2027-04-24',
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
}

/** The fixture garden with that one plant standing in its first bed. */
function hardeningGarden(): GardenSpace {
  const base = space();
  const bed = base.containers[0];
  if (bed === undefined) throw new Error('The fixture garden has no container.');
  return { ...base, plantings: [halfHardened(bed.id)] };
}

/**
 * The overnight card as the generator itself writes one, on a night it offers one.
 *
 * Taken from a real candidate rather than built here, because the window is the
 * whole point of the claim below and a hand-written one can say anything. The
 * generator asks `windowFor('harden_off', passDay, 1)` and the family's bounds
 * are 24 hours at both ends, so the window it produces is exactly the pass day's
 * own UTC day whatever the run has done so far.
 */
async function overnightCardAsRaised(): Promise<Task> {
  const { candidates } = await passOver(
    hardeningGarden(),
    weekSilentOn('', HARDENING_DATES),
    HARDENING_DAY,
    HARDENING_AT,
  );
  const raised = candidates.find((one) => one.family === 'harden_off');
  if (raised === undefined) throw new Error('The generator offered no day of the run.');
  return task({
    id: 'task-harden',
    planting_id: 'planting-hardening',
    template_id: raised.template_id,
    headline: 'Leave the cherry tomato out overnight',
    urgency: raised.urgency,
    window_start: raised.window_start,
    window_end: raised.window_end,
  });
}

describe('a hardening-off card on a night nobody answered for', () => {
  it('is never taken back at all, because its window shuts on the day it was raised', async () => {
    // The claim a round of this branch got wrong and this test now states
    // properly. A day of a hardening-off run is one day, so the generator's own
    // window is the pass day's own UTC day and `lastUsableDate` reads the day the
    // card was raised on. `aDayIsLeftAfterToday` therefore never holds for one,
    // so no hardening card is ever withdrawn and no sentence of this family can
    // reach the book. An earlier version of this test built a card with a window
    // twice as long as anything the generator can produce, and then proved what
    // the diary would say about a state the product cannot enter.
    const card = await overnightCardAsRaised();

    expect(lastUsableDate(card)).toBe(HARDENING_DAY);

    const filed = await filedAgainst(
      hardeningGarden(),
      weekSilentOn(HARDENING_DAY, HARDENING_DATES),
      card,
      HARDENING_DAY,
      HARDENING_AT,
    );

    expect(filed).toStrictEqual([]);
  });

  it('holds the day, and the words it holds it with are split by audience', async () => {
    // What really happens on that morning, and it is the split itself rather
    // than anything the diary draws. The run stops for the night because nothing
    // says a night out is safe; the sentence a gardener would be given says only
    // that, and the one a person debugging it reads names what answered. The
    // wording is kept whether or not today's code has a path to a gardener,
    // because a string that can reach one has to be safe before it does.
    const { held } = await passOver(
      hardeningGarden(),
      weekSilentOn(HARDENING_DAY, HARDENING_DATES),
      HARDENING_DAY,
      HARDENING_AT,
    );
    const heldDay = held.find((one) => one.family === 'harden_off');

    expect(heldDay?.said).toBe(NOTHING_SAID_ABOUT_TONIGHT);
    for (const word of SOURCING_WORDS) expect(heldDay?.said).not.toContain(word);
    expect(heldDay?.reason).toContain('no national model gave a minimum temperature');
  });
});
