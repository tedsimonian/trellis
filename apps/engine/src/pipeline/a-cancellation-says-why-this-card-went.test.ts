import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { CROP_DIR } from '@trellis/config';
import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  lastUsableDate,
  type ClimateCell,
  type Forecast,
  type ForecastDay,
  type FrostAnsweredDay,
  type FrostUnansweredDay,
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
 * plan, written once into an append-only diary. It is the generator's own
 * sentence, and the generator files one hold per night its frost walk passes
 * over, so the reason has to be chosen by the night the card was about rather
 * than by whichever hold names the same plant first.
 *
 * Everything below runs the real rules: the real curated records, the real
 * climate cell, the generator itself, the withdrawal judgement, and the same
 * `cancelledLines` the pass writes with.
 */

/** The garden's own day every pass below runs on, and the first forecast row. */
const PASS_DAY = '2027-04-15';

/** The night the open card is about, which is the night after the pass. */
const THE_CARD_NIGHT = '2027-04-16';

/** The zone the fixture garden stands in, which is what its own day is read in. */
const ZONE = 'America/Chicago';

/** Five in the garden's own morning, which is when the daily cron plans it. */
const PASS_AT = new Date('2027-04-15T10:00:00Z');

/** The gardener reading the scale the figures are stored in. */
const CELSIUS: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** What the diary says when no hold of this card's own night exists to quote. */
const UNSTATED_REASON = 'the weather that justified it has changed';

/** The seven dates the forecast covers, opening on the pass's own day. */
const APRIL_DATES: readonly string[] = [
  PASS_DAY,
  THE_CARD_NIGHT,
  '2027-04-17',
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
 * The row keeps its place and says nobody answered, which is what makes the
 * frost walk hold for it rather than pass over it: there is no probability to
 * raise a card from and none to rule one out either.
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
function weekSilentOn(silent: string): Forecast {
  const days: ForecastDay[] = APRIL_DATES.map((date) =>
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

/**
 * The card an earlier pass raised about the night after this one.
 *
 * Its window shuts at the end of that night, so `lastUsableDate` reads the night
 * itself, which is the one day this card is about.
 */
function cardAboutTheCardNight(): Task {
  return task({
    id: 'task-frost',
    template_id: 'frost.protect.cover',
    headline: 'Cover the cherry tomato',
    urgency: 4,
    window_start: new Date(`${PASS_DAY}T00:00:00Z`),
    window_end: new Date('2027-04-17T00:00:00Z'),
  });
}

/** What the pass would file against that card, on a week with one silent night. */
async function cancellationOn(silent: string): Promise<{ reason: string; note: string }> {
  const { crops, climate } = await realWorld();
  const forecast = weekSilentOn(silent);
  const { candidates, held } = generateCandidates({
    at: PASS_AT,
    today: calendarDayIn(ZONE, PASS_AT),
    units: CELSIUS,
    space: space(),
    crops,
    climate,
    forecast,
    minutesAWeek: null,
    openTasks: [],
    unanswered: [],
    releasedToday: 0,
    releasedThisWeek: 0,
  });

  // The hold the walk really filed, asserted here so a test that stopped
  // reaching the silent night would fail rather than pass on a fallback.
  expect(held.some((one) => one.family === 'frost.protect' && one.about_day === silent)).toBe(true);

  const card = cardAboutTheCardNight();
  const cancelled = revalidate(space(), [card], candidates, held, PASS_AT, PASS_DAY);
  const proposal = cancelled[0];
  if (proposal === undefined) throw new Error('The pass did not take the card back.');
  expect(proposal.statusReason).toBe('precondition_false');

  return {
    reason: proposal.reason,
    note: cancelledLines(card.headline, proposal.reason).note,
  };
}

describe('a frost card the pass takes back', () => {
  it('is not explained by a night it was never about', async () => {
    // The trace: the card is about tomorrow night, no national model answered for
    // today, and tomorrow has thawed. The walk holds for today and proposes
    // nothing, so the card goes; taking the first hold against this plant filed
    // "no national model gave a minimum temperature for 2027-04-15" into the
    // gardener's book under a card about the night after it.
    expect(calendarDayIn(ZONE, PASS_AT)).toBe(PASS_DAY);
    expect(lastUsableDate(cardAboutTheCardNight())).toBe(THE_CARD_NIGHT);

    const filed = await cancellationOn(PASS_DAY);

    expect(filed.note).not.toContain(PASS_DAY);
    expect(filed.reason).toBe(UNSTATED_REASON);
  });

  it('is explained by the night it really is about, where a hold names one', async () => {
    // The other half, so the rule above is not the matcher having gone blind. The
    // silent night is the card's own night now, the hold is a true statement
    // about why this card lost its reason, and it is what the book quotes.
    const filed = await cancellationOn(THE_CARD_NIGHT);

    expect(filed.reason).toContain(THE_CARD_NIGHT);
    expect(filed.note).not.toContain(PASS_DAY);
  });
});
