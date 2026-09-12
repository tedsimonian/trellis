import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { CROP_DIR } from '@trellis/config';
import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  HEAT_RUN_LOOKAHEAD_DAYS,
  TASK_VOLUME_CAPS,
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  addDays,
  forecastDays,
  formatMeasurement,
  lastUsableDate,
  minutesAWeekOf,
  parseIsoDate,
  weeklyReleaseCap,
  type ClimateCell,
  type ForecastDay,
  type ForecastReading,
  type FrostUnansweredDay,
  type GardenSpace,
  type Planting,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import {
  generateCandidates,
  validateCandidates,
  type GenerationContext,
} from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { cancelledLines } from '../copy.js';
import { calendarDayIn } from '../timezone.js';
import { CELL_KEY, answeredDay, space, task } from './fixtures.test-helper.js';
import {
  cancellationsToFile,
  revalidate,
  supersededTasks,
  type Cancellation,
} from './revalidate.js';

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
function weekSilentOn(silent: string, from: readonly string[] = APRIL_DATES): ForecastReading {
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
    days: forecastDays(days),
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

/**
 * Everything one pass is allowed to see, over the real catalogue and cell.
 *
 * The open set is a parameter because the generator and the validator want two
 * different answers to it. `generateCandidates` reads nothing about which tasks
 * are open, which is what makes re-running it ask "would this job be proposed
 * now"; `validateCandidates` reads the set the gardener would be holding once
 * the pass has done what it proposes, which is a retirement short of what they
 * hold this morning. `runSpacePass` builds both the same way.
 *
 * @param garden - The space being planned.
 * @param forecast - The forecast this pass reads.
 * @param on - The garden's own calendar day.
 * @param at - The instant the pass runs at.
 * @param openTasks - What the gardener is holding, for the gate that reads it.
 * @param carried - What the week behind this pass already spent.
 * @returns The context.
 */
async function contextFor(
  garden: GardenSpace,
  forecast: ForecastReading,
  on: string,
  at: Date,
  openTasks: readonly Task[] = [],
  carried: AlreadyCarried = {},
): Promise<GenerationContext> {
  const { crops, climate } = await realWorld();
  return {
    at,
    today: on,
    units: CELSIUS,
    space: garden,
    crops,
    climate,
    forecast,
    // Every garden here is planned on a day the forecast was issued for, which
    // is what the scheduled pass always hands the generator.
    forecastReach: 'reaches_today',
    minutesAWeek: carried.minutesAWeek ?? null,
    openTasks,
    unanswered: [],
    releasedToday: 0,
    releasedThisWeek: carried.releasedThisWeek ?? 0,
  };
}

/**
 * What the gardener was already carrying when this pass began.
 *
 * Every field here is a figure one of the volume gates counts, and the default
 * is the figure that makes that gate inert: no answer about the week, nothing
 * released in it, and nothing open but the card the trace is about. A trace that
 * leaves them all alone is a trace about a pass no cap could bind on, which is
 * worth saying out loud because two claims about the cap were once written that
 * way and neither could have failed.
 */
interface AlreadyCarried {
  /** How long the gardener said their week is, which `weeklyReleaseCap` reads. */
  readonly minutesAWeek?: number;
  /** How many jobs the trailing week has already handed them. */
  readonly releasedThisWeek?: number;
  /** Cards open on the space besides the one the trace is about. */
  readonly alsoOpen?: readonly Task[];
}

/** One pass over one garden, run the way `runSpacePass` runs it. */
async function passOver(
  garden: GardenSpace,
  forecast: ForecastReading,
  on: string,
  at: Date,
): Promise<GeneratorOutput> {
  return generateCandidates(await contextFor(garden, forecast, on, at));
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
  forecast: ForecastReading,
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
  forecast: ForecastReading,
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

/** The morning the supersession trace is walked on, which is the pass's own day. */
const THE_REPLACING_MORNING = '2027-04-16';

/** Five in the garden's own morning of that day. */
const REPLACING_AT = new Date('2027-04-16T10:00:00Z');

/** The week that morning reads, opening on its own day. */
const REPLACING_DATES: readonly string[] = [
  THE_REPLACING_MORNING,
  '2027-04-17',
  '2027-04-18',
  '2027-04-19',
  '2027-04-20',
  '2027-04-21',
  '2027-04-22',
];

/** The night the open card is about, which the models go quiet over. */
const THE_SILENT_NIGHT = '2027-04-17';

/** The night after it, which they still answer for and still call frosty. */
const THE_NIGHT_AFTER = '2027-04-18';

/**
 * A night the models put in a protective band, at the share that band is read off.
 *
 * The elevated band rather than the high one, because the two nights below are
 * one night apart and the elevated band is the one whose lookahead reaches that
 * far. Every other figure on the row is the ordinary April day's.
 */
function frostyNight(date: string): ForecastDay {
  return {
    ...answeredDay(date),
    temperature_min_c: -1,
    frost_probability: 0.45,
    frost_band: 'elevated',
  };
}

/**
 * The week the supersession trace reads: one night unanswered, the next frosty.
 *
 * @param silent - Whether the models have gone quiet about the card's own night.
 * @returns The forecast.
 */
function quietThenFrosty(silent: boolean): ForecastReading {
  const days: ForecastDay[] = REPLACING_DATES.map((date) => {
    if (date === THE_SILENT_NIGHT) return silent ? nightNobodyAnsweredFor(date) : answeredDay(date);
    return date === THE_NIGHT_AFTER ? frostyNight(date) : answeredDay(date);
  });
  return { ...weekSilentOn('', REPLACING_DATES), days: forecastDays(days) };
}

/** Everything the pass would propose against one open card, before it files any of it. */
async function proposalsAgainst(
  garden: GardenSpace,
  forecast: ForecastReading,
  card: Task,
  on: string,
  at: Date,
): Promise<readonly Cancellation[]> {
  const { candidates, held } = await passOver(garden, forecast, on, at);
  return revalidate(garden, [card], candidates, held, forecast, at, on);
}

/** What one pass leaves the gardener holding, which is the claim these traces make. */
interface Holding {
  /** The card they came in with, where the pass did not take it back. */
  readonly kept: readonly Task[];
  /** What the validator released, which is what becomes a new card. */
  readonly released: readonly TaskCandidate[];
}

/**
 * One whole pass over one open card, in the order `runSpacePass` takes it.
 *
 * The step the traces below exist for is the last one. A judgement that keeps a
 * card is only half an outcome: the kept card stays in the open set, and
 * `rejectForDuplicate` is what decides whether the fresh candidate ever reaches
 * the gardener. So the retired cards come out of the open set and are named to
 * the validator, exactly as the pass does it, and the claim is read off what the
 * validator released rather than off what the revalidation proposed.
 *
 * @param garden - The space being planned.
 * @param forecast - The forecast this pass reads.
 * @param card - The one card the gardener is already holding.
 * @param on - The garden's own calendar day.
 * @param at - The instant the pass runs at.
 * @param carried - What the week behind this pass already spent.
 * @returns What the gardener is left with.
 */
async function holdingAfter(
  garden: GardenSpace,
  forecast: ForecastReading,
  card: Task,
  on: string,
  at: Date,
  carried: AlreadyCarried = {},
): Promise<Holding> {
  const open = [card, ...(carried.alsoOpen ?? [])];
  const { candidates, held } = await passOver(garden, forecast, on, at);
  const proposed = revalidate(garden, open, candidates, held, forecast, at, on);
  const kept = open.filter((one) => !proposed.some((entry) => entry.task.id === one.id));
  const context = await contextFor(garden, forecast, on, at, kept, carried);
  const { validated } = validateCandidates(context, candidates, supersededTasks(proposed));
  return { kept, released: validated };
}

/**
 * The fixture garden narrowed to the one plant a trace is about.
 *
 * A weather card is one card per container, so a garden with three plants in two
 * beds answers a claim about one card with two of them. Narrowing is what keeps
 * "the gardener receives the later card" a claim about a card rather than about
 * a list.
 *
 * @param plantingId - The plant the trace is about.
 * @returns The garden holding it alone.
 */
function oneBedOf(plantingId: string): GardenSpace {
  const base = space();
  const only = base.plantings.find((row) => row.id === plantingId);
  if (only === undefined) throw new Error(`The fixture garden has no planting ${plantingId}.`);
  return { ...base, plantings: [only] };
}

describe('a frost card a fresher warning would replace', () => {
  it('is left standing, and the night that is forecast to freeze still gets through', async () => {
    // Silence arriving through the supersession door. The card is about the
    // 17th; this morning the models say nothing about that night and still put
    // the 18th in a protective band, so the frost walk holds for the 17th and
    // raises a candidate for the 18th. A frost card's subject is the container,
    // so the two pair as one job and the warning the gardener is holding reads
    // as stale about its night.
    //
    // Retiring it hands them a warning about the later night and takes away the
    // one about the nearer night nobody answered for, which is the night that
    // may already be falling. So the card is left standing, and that is half the
    // rule. The other half is here: a frost window spans every night of the
    // warning, so the card left standing overlapped the fresh candidate and
    // refused it as a repeat, and the gardener heard nothing at all about the
    // night that really was forecast to freeze. Both warnings are true and they
    // are about two different nights, which is what the invariant permits.
    const garden = oneBedOf('planting-1');
    const card = frostCard(THE_SILENT_NIGHT);
    const holding = await holdingAfter(
      garden,
      quietThenFrosty(true),
      card,
      THE_REPLACING_MORNING,
      REPLACING_AT,
    );

    expect(lastUsableDate(card)).toBe(THE_SILENT_NIGHT);
    expect(holding.kept).toStrictEqual([card]);
    expect(
      holding.released
        .filter((one) => one.family === 'frost.protect')
        .map((one) => lastUsableDate(one)),
    ).toStrictEqual([THE_NIGHT_AFTER]);
  });

  it('is replaced by it where the night it names was answered', async () => {
    // The control, so the claim above is the guard holding rather than the
    // supersession having gone blind. The same card and the same fresher
    // warning over a week that answers for both nights: the pass really did
    // have something to judge the card on, the correction goes out, and this
    // time it goes out in place of the card rather than beside it.
    const garden = oneBedOf('planting-1');
    const forecast = quietThenFrosty(false);
    const card = frostCard(THE_SILENT_NIGHT);
    const proposals = await proposalsAgainst(
      garden,
      forecast,
      card,
      THE_REPLACING_MORNING,
      REPLACING_AT,
    );
    const holding = await holdingAfter(garden, forecast, card, THE_REPLACING_MORNING, REPLACING_AT);

    expect(proposals.map((one) => one.statusReason)).toStrictEqual(['superseded_by_new_task']);
    expect(holding.kept).toStrictEqual([]);
    expect(
      holding.released
        .filter((one) => one.family === 'frost.protect')
        .map((one) => lastUsableDate(one)),
    ).toStrictEqual([THE_NIGHT_AFTER]);
  });
});

/** The shortest week the product offers, as the figure the release cap is read at. */
const A_SHORT_WEEK_MINUTES = minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND.ten_minutes);

/** How many jobs that week buys, which is what the gardener has already had. */
const A_SHORT_WEEKS_JOBS = weeklyReleaseCap(A_SHORT_WEEK_MINUTES);

/** Open cards that fill the space to one short of its own limit. */
const A_FULL_SPACE = TASK_VOLUME_CAPS.maxOpenPerSpace - 1;

/**
 * A card about no weather at all, which a pass can neither retire nor replace.
 *
 * Filler for the count the per-space gate reads, and it has to be work the
 * revalidation leaves alone or the pass would empty the space it is meant to
 * fill: only weather-dependent tasks are re-tested, so a sowing stands through
 * the pass whatever the forecast says.
 */
function anOpenSowing(index: number): Task {
  return task({
    id: `task-sowing-${String(index)}`,
    planting_id: 'planting-1',
    template_id: 'sow.direct.open_window',
    headline: 'Sow the next row',
    weather_dependent: false,
    window_start: new Date(`${PASS_DAY}T00:00:00Z`),
    window_end: new Date('2027-04-30T00:00:00Z'),
  });
}

/** The space filled to one short of its limit, so the kept card is the eighth. */
function aSpaceAlreadyFull(): readonly Task[] {
  return Array.from({ length: A_FULL_SPACE }, (_ignored, index) => anOpenSowing(index));
}

/** What a pass released about the night that really is forecast to freeze. */
function frostNightsIn(holding: Holding): readonly string[] {
  return holding.released
    .filter((one) => one.family === 'frost.protect')
    .map((one) => lastUsableDate(one));
}

describe('the volume cap, against a warning the kept card made room for', () => {
  // The same trace both ways up. The gardener holds a card about a night nobody
  // answered for, the pass cannot judge it and keeps it, and the correction
  // about the night that really was forecast only reached the validator because
  // the kept card's silence waived the duplicate rule. That waiver says the two
  // are not one job, so the correction is the card they already hold with the
  // night put right rather than a second job competing for their week, and the
  // cap may not withhold it any more than it may withhold the replacement a
  // supersession would have produced from the same pass.
  //
  // Each test below sets a gate that really binds and proves it binds by
  // reading what the same pass released with the gate inert. Two earlier
  // attempts at this claim left every one of those figures at its default, so
  // no cap could bind and neither could have failed however the rule was
  // written.

  it('does not withhold it from a gardener whose short week is already spent', async () => {
    const garden = oneBedOf('planting-1');
    const card = frostCard(THE_SILENT_NIGHT);
    const forecast = quietThenFrosty(true);
    const spent = {
      minutesAWeek: A_SHORT_WEEK_MINUTES,
      releasedThisWeek: A_SHORT_WEEKS_JOBS,
    };
    const holding = await holdingAfter(
      garden,
      forecast,
      card,
      THE_REPLACING_MORNING,
      REPLACING_AT,
      spent,
    );
    const unspent = await holdingAfter(garden, forecast, card, THE_REPLACING_MORNING, REPLACING_AT);

    expect(holding.kept).toStrictEqual([card]);
    expect(frostNightsIn(holding)).toStrictEqual([THE_NIGHT_AFTER]);
    // The gate is live rather than merely configured: the same pass hands this
    // gardener less than it hands one whose week is untouched.
    expect(holding.released.length).toBeLessThan(unspent.released.length);
  });

  it('does not withhold it from a gardener whose space is already full', async () => {
    const garden = oneBedOf('planting-1');
    const card = frostCard(THE_SILENT_NIGHT);
    const forecast = quietThenFrosty(true);
    const full = { alsoOpen: aSpaceAlreadyFull() };
    const holding = await holdingAfter(
      garden,
      forecast,
      card,
      THE_REPLACING_MORNING,
      REPLACING_AT,
      full,
    );
    const roomy = await holdingAfter(garden, forecast, card, THE_REPLACING_MORNING, REPLACING_AT);

    // The kept card is the eighth open task, so the per-space limit is met
    // before this pass proposes anything at all.
    expect(holding.kept).toHaveLength(TASK_VOLUME_CAPS.maxOpenPerSpace);
    expect(frostNightsIn(holding)).toStrictEqual([THE_NIGHT_AFTER]);
    expect(holding.released.length).toBeLessThan(roomy.released.length);
  });
});

/**
 * The mirror of `quietThenFrosty`: the nearer night freezes, the farther is silent.
 *
 * The same two nights, and the trace the other way round. The generator walks
 * the forecast in date order and covers the first frosty night it reaches, so
 * here the candidate it pushes is about a night BEFORE the open card's rather
 * than after it. That is the direction `frostNightIsAfter` fires in, and it is
 * the direction neither cap test above could reach.
 *
 * @param silent - Whether the models have gone quiet about the farther night.
 * @returns The forecast.
 */
function frostyThenQuiet(silent: boolean): ForecastReading {
  const days: ForecastDay[] = REPLACING_DATES.map((date) => {
    if (date === THE_NIGHT_AFTER) return silent ? nightNobodyAnsweredFor(date) : answeredDay(date);
    return date === THE_SILENT_NIGHT ? frostyNight(date) : answeredDay(date);
  });
  return { ...weekSilentOn('', REPLACING_DATES), days: forecastDays(days) };
}

describe('the volume cap, against a warning about a night nearer than the kept card', () => {
  // The other direction, and it is the one that costs the most. The gardener
  // holds a card about the farther of two nights, the models have since gone
  // quiet about it, and the nearer night is now forecast to freeze. The card is
  // kept because the pass cannot judge it, and the nearer night's warning gets
  // past the duplicate rule on its own account: a nearer frost is new
  // information rather than a repeat, which is what `frostNightIsAfter` says.
  //
  // That carve-out is about which of two live cards may refuse the other. Read
  // as the pairing it is not, it hid the kept card from the cap exemption, so
  // the correction ran the full volume ladder and a gardener whose week was
  // spent lost the warning about the nearer night altogether. The nearer night
  // is the one already falling, so there is no later pass to put it back.

  it('does not withhold the nearer night from a gardener whose short week is spent', async () => {
    const garden = oneBedOf('planting-1');
    const card = frostCard(THE_NIGHT_AFTER);
    const forecast = frostyThenQuiet(true);
    const spent = {
      minutesAWeek: A_SHORT_WEEK_MINUTES,
      releasedThisWeek: A_SHORT_WEEKS_JOBS,
    };
    const holding = await holdingAfter(
      garden,
      forecast,
      card,
      THE_REPLACING_MORNING,
      REPLACING_AT,
      spent,
    );
    const unspent = await holdingAfter(garden, forecast, card, THE_REPLACING_MORNING, REPLACING_AT);

    expect(lastUsableDate(card)).toBe(THE_NIGHT_AFTER);
    expect(holding.kept).toStrictEqual([card]);
    expect(frostNightsIn(holding)).toStrictEqual([THE_SILENT_NIGHT]);
    expect(holding.released.length).toBeLessThan(unspent.released.length);
  });

  it('does not withhold the nearer night from a gardener whose space is full', async () => {
    const garden = oneBedOf('planting-1');
    const card = frostCard(THE_NIGHT_AFTER);
    const forecast = frostyThenQuiet(true);
    const full = { alsoOpen: aSpaceAlreadyFull() };
    const holding = await holdingAfter(
      garden,
      forecast,
      card,
      THE_REPLACING_MORNING,
      REPLACING_AT,
      full,
    );
    const roomy = await holdingAfter(garden, forecast, card, THE_REPLACING_MORNING, REPLACING_AT);

    expect(holding.kept).toHaveLength(TASK_VOLUME_CAPS.maxOpenPerSpace);
    expect(frostNightsIn(holding)).toStrictEqual([THE_SILENT_NIGHT]);
    expect(holding.released.length).toBeLessThan(roomy.released.length);
  });

  it('retires the card instead where the night it names was answered', async () => {
    // The control, and it is what the product did before this branch. With both
    // nights answered the kept-card rule never fires: the card about the farther
    // night is retired against the nearer candidate, so the correction is a
    // supersession replacement and is exempt by the older of the two routes.
    // The gardener receives the nearer night's warning either way, which is what
    // makes the claim above about the route rather than about the outcome.
    const garden = oneBedOf('planting-1');
    const card = frostCard(THE_NIGHT_AFTER);
    const forecast = frostyThenQuiet(false);
    const spent = {
      minutesAWeek: A_SHORT_WEEK_MINUTES,
      releasedThisWeek: A_SHORT_WEEKS_JOBS,
    };
    const proposals = await proposalsAgainst(
      garden,
      forecast,
      card,
      THE_REPLACING_MORNING,
      REPLACING_AT,
    );
    const holding = await holdingAfter(
      garden,
      forecast,
      card,
      THE_REPLACING_MORNING,
      REPLACING_AT,
      spent,
    );

    expect(proposals.map((one) => one.statusReason)).toStrictEqual(['superseded_by_new_task']);
    expect(holding.kept).toStrictEqual([]);
    expect(frostNightsIn(holding)).toStrictEqual([THE_SILENT_NIGHT]);
  });
});

/** A day hot enough for the onset temperature of every crop in the fixture garden. */
const A_HOT_DAY_C = 32;

/** The day the heat trace's card is about, which this pass has no row for at all. */
const THE_MISSING_DAY = '2027-04-16';

/** The two days the spell really lands on, which are answered and are hot. */
const THE_SPELL_AHEAD: readonly string[] = ['2027-04-17', '2027-04-18'];

/** The last hot day of that spell, which is the day the fresh card is about. */
const THE_SPELL_ENDS_ON = '2027-04-18';

/**
 * The week with the card's own day gone out of the middle of it.
 *
 * A day the aggregate gave an incomplete reading for is dropped at the weather
 * edge rather than carried as a blank, so `forecast.days` is a list of the days
 * that were forecast and never a run of consecutive ones. That is the shape of
 * silence a heat card meets: the two figures its judgement turns on are on every
 * row or the row is not there, so the only way this pass can have nothing to say
 * about the day a heat card names is for the row to be missing.
 *
 * @param gap - Whether the card's own day has gone.
 * @returns The forecast.
 */
function aSpellAfterAGap(gap: boolean): ForecastReading {
  const days: ForecastDay[] = APRIL_DATES.filter((date) => !gap || date !== THE_MISSING_DAY).map(
    (date) =>
      THE_SPELL_AHEAD.includes(date)
        ? { ...answeredDay(date), temperature_max_c: A_HOT_DAY_C }
        : answeredDay(date),
  );
  return { ...weekSilentOn(''), days: forecastDays(days) };
}

/** The open heat card, standing for a spell that ended on the day the pass lost. */
function heatCardOverTheGap(): Task {
  return task({
    id: 'task-heat-gap',
    planting_id: 'planting-2',
    template_id: 'heat.protect.bolt',
    headline: 'Shade the radish',
    urgency: 4,
    window_start: new Date(`${PASS_DAY}T00:00:00Z`),
    window_end: addDays(parseIsoDate(THE_MISSING_DAY), 1),
  });
}

describe('a heat card a fresher spell would replace', () => {
  it('is left standing, and the spell that is forecast still gets through', async () => {
    // The same shape as the frost trace above, on the other family that holds a
    // card about an event rather than about a day. `heat.protect` had no
    // carve-out of any kind in the duplicate rule, so writing this for frost
    // alone would have left the identical defect standing here.
    //
    // The card stands for a spell ending on the day this pass lost, so there is
    // no figure of any kind to judge it on and it is kept. A heat window runs to
    // the end of the spell, so the kept card overlapped the fresh candidate for
    // the spell that really is coming and refused it: the gardener kept a card
    // about a spell nobody could say anything about and was told nothing about
    // the days forecast to reach the temperature the crop bolts at.
    const garden = oneBedOf('planting-2');
    const card = heatCardOverTheGap();
    const forecast = aSpellAfterAGap(true);
    expect([...forecast.days.inDateOrder()].map((one) => one.date)).not.toContain(THE_MISSING_DAY);

    const holding = await holdingAfter(garden, forecast, card, PASS_DAY, PASS_AT);

    expect(lastUsableDate(card)).toBe(THE_MISSING_DAY);
    expect(holding.kept).toStrictEqual([card]);
    expect(
      holding.released
        .filter((one) => one.family === 'heat.protect')
        .map((one) => lastUsableDate(one)),
    ).toStrictEqual([THE_SPELL_ENDS_ON]);
  });

  it('is replaced by it where the day it names was forecast', async () => {
    // The control on the heat side. The same card and the same spell over a week
    // with no gap in it: the pass really did have the day the card is about, the
    // card is retired as stale rather than kept, and the correction goes out in
    // its place.
    const garden = oneBedOf('planting-2');
    const forecast = aSpellAfterAGap(false);
    const card = heatCardOverTheGap();
    const proposals = await proposalsAgainst(garden, forecast, card, PASS_DAY, PASS_AT);
    const holding = await holdingAfter(garden, forecast, card, PASS_DAY, PASS_AT);

    expect(proposals.map((one) => one.statusReason)).toStrictEqual(['superseded_by_new_task']);
    expect(holding.kept).toStrictEqual([]);
    expect(
      holding.released
        .filter((one) => one.family === 'heat.protect')
        .map((one) => lastUsableDate(one)),
    ).toStrictEqual([THE_SPELL_ENDS_ON]);
  });
});

/**
 * What the gardener is left holding once the cancellation is written.
 *
 * The other half of the split, read from the gardener's end rather than the
 * log's. The book keeps a sentence saying why a job left their plan for the rest
 * of the season, so "the weather that justified it has changed" is a poor entry
 * where the rule that declined knew something better: it is true of every
 * cancellation the product can make and therefore says nothing about this one.
 *
 * Which families can reach the book at all is decided by their own windows, and
 * it is narrower than it looks. A card is never taken back on its own last day,
 * so a family whose window is the pass day's own day can never be withdrawn:
 * `harden_off` and `greenhouse.vent` were already known to be in that position,
 * and `water.outdoor` is too, because `pushWaterOutdoor` asks for one day and
 * the family's floor is twenty-four hours. What is left is the two weather
 * interrupts, whose windows run to the night or the spell they name.
 *
 * The sentences are written where the gate decides all the same, whether or not
 * today's readers reach them, because a string that can reach a gardener has to
 * be safe before it does.
 */

/** The last hot day of the spell the open heat card was raised for. */
const THE_SPELL_ENDED = '2027-04-17';

/** The two days the spell really lands on in today's forecast, which is further out. */
const THE_SPELL_MOVED_TO: readonly string[] = ['2027-04-20', '2027-04-21'];

/** Rain on every day of the week, which is more than any stage here asks for. */
const RAIN_A_DAY_MM = 8;

/** The temperature a frost-free heater in the fixture greenhouse is set to hold. */
const HEATER_SET_POINT_C = 2;

/** The week with the heat spell standing at the far end of it. */
function theSpellMovedOut(): ForecastReading {
  const days: ForecastDay[] = APRIL_DATES.map((date) =>
    THE_SPELL_MOVED_TO.includes(date)
      ? { ...answeredDay(date), temperature_max_c: A_HOT_DAY_C }
      : answeredDay(date),
  );
  return { ...weekSilentOn(''), days: forecastDays(days) };
}

/** The same week with rain on every day of it. */
function aWetWeek(): ForecastReading {
  const days: ForecastDay[] = APRIL_DATES.map((date) => ({
    ...answeredDay(date),
    precipitation_mm: RAIN_A_DAY_MM,
    precipitation_probability: 1,
  }));
  return { ...weekSilentOn(''), days: forecastDays(days) };
}

/**
 * The open heat card, standing for a spell that has since moved further out.
 *
 * The window runs to the end of the spell's last hot day, which is what
 * `shadeDays` asks for, so `lastUsableDate` reads that day and the card is still
 * about a day ahead of the pass.
 */
function heatCard(): Task {
  return task({
    id: 'task-heat',
    planting_id: 'planting-2',
    template_id: 'heat.protect.bolt',
    headline: 'Shade the radish',
    urgency: 4,
    window_start: new Date(`${PASS_DAY}T00:00:00Z`),
    window_end: addDays(parseIsoDate(THE_SPELL_ENDED), 1),
  });
}

/** The fixture garden under glass, with a heater the gardener gave a set point for. */
function heatedGreenhouse(): GardenSpace {
  return {
    ...space(),
    exposure: 'greenhouse',
    greenhouse: {
      structure: 'freestanding_polycarbonate',
      heating: 'frost_free_heater',
      heater_set_point_c: HEATER_SET_POINT_C,
      ventilation: 'manual_vents_only',
      shading: 'none',
      thermometer: 'min_max_thermometer',
      glazing_layers: 1,
      floor_area_m2: 6,
    },
  };
}

/**
 * A protective night mild enough for that heater to hold through.
 *
 * One model in four putting the night under, which is the elevated band, with
 * the median of the four minima above the set point. That is the one shape in
 * which the heater rule can fire at all: the high band puts most of the models
 * below freezing, which puts the median there too, and no heater is set below
 * freezing.
 */
function aNightTheHeaterHolds(date: string): ForecastDay {
  return {
    ...answeredDay(date),
    temperature_min_c: HEATER_SET_POINT_C,
    frost_probability: 0.25,
    frost_band: 'elevated',
  };
}

/** The week with that night standing in it. */
function aNightUnderGlass(): ForecastReading {
  const days: ForecastDay[] = APRIL_DATES.map((date) =>
    date === THE_CARD_NIGHT ? aNightTheHeaterHolds(date) : answeredDay(date),
  );
  return { ...weekSilentOn(''), days: forecastDays(days) };
}

/** The card the greenhouse gardener is holding about that night. */
function greenhouseFrostCard(): Task {
  return task({
    id: 'task-frost-glass',
    template_id: 'frost.protect.cover_greenhouse',
    headline: 'Cover the cherry tomato',
    urgency: 4,
    window_start: new Date(`${PASS_DAY}T00:00:00Z`),
    window_end: addDays(parseIsoDate(THE_CARD_NIGHT), 1),
  });
}

describe('the sentence a cancelled card leaves in the book', () => {
  it("says what the heat card's own rule decided, in the gardener's own units", async () => {
    // A spell that has moved further out than the product raises shade cards
    // for. Nothing has gone wrong with the plant and nothing is wrong with the
    // weather: the cloth is simply not needed yet, which is a thing a gardener
    // can act on and "the weather that justified it has changed" is not.
    const { crops } = await realWorld();
    const onset = crops.get('radish')?.heat?.day_max_temp_c.min;
    if (onset === undefined) throw new Error('The radish record states no heat onset.');
    const card = heatCard();

    expect(lastUsableDate(card)).toBe(THE_SPELL_ENDED);

    const filed = await withdrawalOf(space(), theSpellMovedOut(), card, PASS_DAY, PASS_AT);

    expect(filed.note).toBe(
      `a spell at or above ${formatMeasurement({ value: onset, unit: 'C' }, CELSIUS)} is still too far off to put shade up for.`,
    );
    expect(filed.detail).toContain(`beyond the ${String(HEAT_RUN_LOOKAHEAD_DAYS)} day lookahead`);
    for (const word of SOURCING_WORDS) expect(filed.note).not.toContain(word);
  });

  it('names no calendar date in the heat sentence, whatever the log says', async () => {
    // The log names the day the spell starts on, because a person debugging a
    // retirement needs it. The book never does: a date in a sentence is the one
    // thing `dayAndShortMonth` exists to keep out of the product's prose.
    const filed = await withdrawalOf(space(), theSpellMovedOut(), heatCard(), PASS_DAY, PASS_AT);

    for (const date of APRIL_DATES) expect(filed.note).not.toContain(date);
    expect(filed.detail).toContain(THE_SPELL_MOVED_TO[0]);
  });

  it("says what the frost card's own rule decided, without naming the night", async () => {
    // The one gate of this family a withdrawal can really land on. The card was
    // raised when the night was colder; this morning the median low sits at the
    // set point the gardener gave, so their own heater covers it and the walk
    // proposes nothing. The book says which fact took the card away, and the
    // figure in it is the gardener's own answer rather than anything measured.
    const card = greenhouseFrostCard();

    expect(lastUsableDate(card)).toBe(THE_CARD_NIGHT);

    const filed = await withdrawalOf(
      heatedGreenhouse(),
      aNightUnderGlass(),
      card,
      PASS_DAY,
      PASS_AT,
    );

    expect(filed.note).toBe(
      `the greenhouse heater is set to hold ${formatMeasurement({ value: HEATER_SET_POINT_C, unit: 'C' }, CELSIUS)}, which covers that night.`,
    );
    expect(filed.note).not.toContain(THE_CARD_NIGHT);
    for (const word of SOURCING_WORDS) expect(filed.note).not.toContain(word);
  });

  it('never reaches the book from a watering card, because that window is one day', async () => {
    // The finding this answers named `water.outdoor` as one of the families that
    // can be withdrawn. It cannot: `pushWaterOutdoor` asks for one day and the
    // family's floor is twenty-four hours, so the window is the pass day's own
    // day, `lastUsableDate` reads the day the card was raised on, and a card is
    // never taken back on its own last day. The sentence is written all the
    // same, so it is safe before some later window reaches it.
    const dry = await passOver(space(), weekSilentOn(''), PASS_DAY, PASS_AT);
    const raised = dry.candidates.find((one) => one.family === 'water.outdoor');
    if (raised === undefined) throw new Error('The generator offered no watering.');

    expect(lastUsableDate(raised)).toBe(PASS_DAY);

    const wet = await passOver(space(), aWetWeek(), PASS_DAY, PASS_AT);
    const rained = wet.held.find((one) => one.family === 'water.outdoor');

    expect(wet.candidates.filter((one) => one.family === 'water.outdoor')).toStrictEqual([]);
    expect(rained?.said).toContain('which covers the');
    expect(rained?.said).toContain('these plants need');
    for (const word of SOURCING_WORDS) expect(rained?.said).not.toContain(word);
  });
});
