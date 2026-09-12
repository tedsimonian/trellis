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
  type FrostAnsweredDay,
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
import { space, task } from './fixtures.test-helper.js';
import { revalidate } from './revalidate.js';

/**
 * What the book says about a card the pass took back, which is a claim.
 *
 * A cancellation entry is the gardener's own record of why a job left their
 * plan, written once into an append-only diary. Two things have to hold of it.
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
 * `cancelledLines` the pass writes with.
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

/** What it says instead where the night itself went unanswered. */
const NOTHING_SAID_ABOUT_THAT_NIGHT = 'nothing said whether that night would be frosty';

/** The same about tonight, which is the only night a day of a run is about. */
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

/** One ordinary April day, well clear of freezing, with every model answering. */
function mildDay(date: string): FrostAnsweredDay {
  return {
    date,
    temperature_min_c: 7,
    temperature_max_c: 15,
    precipitation_mm: 0,
    precipitation_probability: 0,
    soil_temperature_c: 11,
    sunshine_fraction: 0,
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: 0,
    frost_band: 'none',
    temperature_min_source: 'multi_model_median',
    temperature_max_source: 'multi_model_median',
    frost_probability_resolution: 'multi_model',
    frost_member_count: 4,
  };
}

/**
 * The same day with no national model behind its minimum.
 *
 * The row keeps its place and says nobody answered, which is what makes a rule
 * hold for it rather than pass over it: there is no probability to raise a card
 * from and none to rule one out either.
 */
function nightNobodyAnsweredFor(date: string): FrostUnansweredDay {
  return {
    ...mildDay(date),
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
    date === silent ? nightNobodyAnsweredFor(date) : mildDay(date),
  );
  return {
    cell_key: '44.98_-93.26',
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

/** One pass over one garden, with one open card in it, and what it filed. */
async function passOver(
  garden: GardenSpace,
  forecast: Forecast,
  card: Task,
  on: string,
  at: Date,
): Promise<Filed> {
  const { crops, climate } = await realWorld();
  const { candidates, held } = generateCandidates({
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

  const cancelled = revalidate(garden, [card], candidates, held, at, on);
  const proposal = cancelled[0];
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
  return passOver(space(), weekSilentOn(silent), card, PASS_DAY, PASS_AT);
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

  it('tells the gardener what the silence meant, in their own words', async () => {
    // The second trace, and the one the sourcing rule is about: the card is
    // about a night two out and that is the night nothing answered for. There is
    // a true thing to say and the book says it, without telling the gardener
    // which weather models this product reads.
    const card = frostCard(TWO_NIGHTS_OUT);
    expect(lastUsableDate(card)).toBe(TWO_NIGHTS_OUT);

    const filed = await frostPass(TWO_NIGHTS_OUT, card);

    expect(filed.note).toBe(`${NOTHING_SAID_ABOUT_THAT_NIGHT}.`);
    for (const word of SOURCING_WORDS) expect(filed.note).not.toContain(word);
    expect(filed.note).not.toContain(TWO_NIGHTS_OUT);
  });

  it('keeps the precise sentence where somebody debugging it can read it', async () => {
    // The other half of the split. Nothing is lost: the reading that decided it,
    // the night it was about and what answered for that night all stay on the
    // event, which is where a person looking into a retirement goes.
    const filed = await frostPass(TWO_NIGHTS_OUT, frostCard(TWO_NIGHTS_OUT));

    expect(filed.detail).toContain(TWO_NIGHTS_OUT);
    expect(filed.detail).toContain('no national model gave a minimum temperature');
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

/** The same week with a hard frost every model answered for, on one of its days. */
function weekFrostyOn(frosty: string): Forecast {
  const week = weekSilentOn('', HARDENING_DATES);
  return {
    ...week,
    days: week.days.map((day) =>
      day.date === frosty
        ? {
            ...mildDay(day.date),
            frost_probability: 0.8,
            frost_band: 'high',
            temperature_min_c: -2,
          }
        : day,
    ),
  };
}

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

/** The card asking for last night out, raised by the pass before this one. */
function overnightCard(): Task {
  return task({
    id: 'task-harden',
    planting_id: 'planting-hardening',
    template_id: 'harden_off.overnight',
    headline: 'Leave the cherry tomato out overnight',
    urgency: 3,
    window_start: new Date(`${HARDENING_DAY}T00:00:00Z`),
    window_end: new Date('2027-04-27T00:00:00Z'),
  });
}

describe('a hardening-off card the pass takes back', () => {
  it('tells the gardener what the silence meant and names no model', async () => {
    // The easier path of the two, because this hold names no day at all, so it
    // is what any hardening card withdrawn on an unanswered night reads.
    const filed = await passOver(
      hardeningGarden(),
      weekSilentOn(HARDENING_DAY, HARDENING_DATES),
      overnightCard(),
      HARDENING_DAY,
      HARDENING_AT,
    );

    expect(filed.note).toBe(`${NOTHING_SAID_ABOUT_TONIGHT}.`);
    for (const word of SOURCING_WORDS) expect(filed.note).not.toContain(word);
    expect(filed.detail).toContain('no national model gave a minimum temperature');
  });

  it('says only what the product publishes where the night was answered', async () => {
    // The control, and it is the same rule holding for a different reason: a
    // frost every model agreed on also stops the night out, and that hold's
    // sentence is a log line stating a probability. The book gets the product's
    // own sentence instead, because the rule wrote the gardener none.
    const filed = await passOver(
      hardeningGarden(),
      weekFrostyOn(HARDENING_DAY),
      overnightCard(),
      HARDENING_DAY,
      HARDENING_AT,
    );

    expect(filed.note).toBe(`${UNSTATED_REASON}.`);
    expect(filed.detail).toContain('percent likely tonight');
  });
});
