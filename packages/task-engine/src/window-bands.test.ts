import {
  MIN_BAND_CLAMPED_WINDOW_HOURS,
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  differenceInDays,
  formatIsoDate,
  parseIsoDate,
  type Planting,
  type TaskCandidate,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import { validateCandidates } from './validate.js';
import { contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/*
 * A job's window and the calendar band it was read from are two different
 * things, and the family floor in `WINDOW_BOUNDS_BY_FAMILY` knows nothing about
 * the second. That floor is right in the general case, which is why it exists,
 * and wrong at the end of a band: a sowing offered two days before its window
 * shut used to be given a whole week to be done in, so the product put a due
 * date on a sowing after the day it had itself decided was too late.
 *
 * The dates every assertion below rests on, for Minneapolis in 2027. The average
 * last spring frost is 21 April and the ninth-in-ten date is 3 May.
 *
 * - radish is hardy and sows outdoors 4 weeks before the average to 6 weeks
 *   after it, so its curated spring band runs 24 March to 2 June, and it has a
 *   second window ending on the last day a sowing still reaches picking; radish
 *   is sown at intervals, so that second window opens the day the first shuts
 * - lettuce is sown once a season, so its two windows do not meet, and it is
 *   the crop the handover between them is read off here
 * - radish seed therefore has to be in hand by 10 March, a fortnight before the
 *   sowing task is first offered
 * - radish sows again every 10 days at the top of its record's range
 * - cherry tomato is tender and goes out on 5 May, 5 to 8 weeks after it is sown
 *   under cover, so its indoor sowing band runs 10 March to 31 March
 *
 * A band closes at the end of its own last day rather than at the midnight that
 * starts it, because that last day is a day the rules' own hold gates still
 * offer the job on.
 */

/** The last day radish may be sown outdoors in its curated spring band. */
const RADISH_SPRING_BAND_CLOSES = '2027-06-02';

/** The instant that day ends, which is where a clamped window now lands. */
const RADISH_SPRING_BAND_ENDS = '2027-06-03';

/** The last day cherry tomato may be sown under cover here. */
const TOMATO_INDOOR_BAND_CLOSES = '2027-03-31';

/** The last day radish seed may arrive. */
const RADISH_SEED_BY = '2027-03-10';

/**
 * The last day a radish sowing still reaches picking before the frost.
 *
 * Radish is hardy, so it is planned against the average first autumn frost on
 * 14 October, and its record's own longest run to picking is 45 days.
 */
const RADISH_LATE_BAND_CLOSES = '2027-08-30';

/** The instant that day ends. */
const RADISH_LATE_BAND_ENDS = '2027-08-31';

/**
 * The day radish's late window opens, which is the day its curated band shuts.
 *
 * Radish's record says `interval`, so the season runs unbroken from the first
 * sowing to the frost cutoff rather than stopping for the summer. A crop sown
 * once a season still counts a run back from the day its late window shuts; see
 * `lateWindowOpens` in `dates.ts`.
 */
const RADISH_LATE_BAND_OPENS = '2027-06-02';

/** The last day lettuce may be sown in its curated spring band here. */
const LETTUCE_SPRING_BAND_CLOSES = '2027-04-07';

/** The day lettuce's late window opens, three weeks back from 26 July. */
const LETTUCE_LATE_BAND_OPENS = '2027-07-05';

/** Hours in one day, for reading a window bound stated in hours back as days. */
const HOURS_PER_DAY = 24;

/** The week `ruleTransplant` asks for, which nothing narrows because it has no band. */
const TRANSPLANT_REQUESTED_DAYS = 7;

/** Milliseconds in one hour, for measuring a window the way the validator does. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/** How long a candidate's window runs, in hours. */
function windowHours(candidate: TaskCandidate): number {
  return (
    (candidate.window_end.getTime() - candidate.window_start.getTime()) / MILLISECONDS_PER_HOUR
  );
}

/** A context on a date, with a forecast that covers exactly that date. */
async function dayIn(date: string, plantings: readonly Planting[]): Promise<GenerationContext> {
  return contextAt(date, plantings, { forecast: forecastFrom([date]) });
}

/** The candidate of one family a pass produced, if it produced one. */
function candidateOf(context: GenerationContext, family: string): TaskCandidate | undefined {
  return generateCandidates(context).candidates.find((row) => row.family === family);
}

/** A radish batch that actually went into the ground on a date. */
function sownOn(date: string): Planting {
  return planting({
    id: 'p1',
    crop_slug: 'radish',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: date,
    started_on: date,
  });
}

describe('a sowing window well inside its band', () => {
  it('keeps the whole length its family gives it', async () => {
    const context = await dayIn('2027-04-15', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const sow = candidateOf(context, 'sow.direct');

    // 48 days of band left, so the family ceiling of three weeks is what bounds
    // it and the band never comes into it.
    expect(windowHours(sow!)).toBe(WINDOW_BOUNDS_BY_FAMILY['sow.direct'].maxHours);
    expect(formatIsoDate(sow!.window_end)).toBe('2027-05-06');
    expect(sow?.window_clamped_to_band).toBe(false);
  });
});

describe('a sowing window at the exact edge of its band', () => {
  it('ends when the band ends rather than a week later', async () => {
    const context = await dayIn(RADISH_SPRING_BAND_CLOSES, [
      planting({ id: 'p1', crop_slug: 'radish' }),
    ]);
    const sow = candidateOf(context, 'sow.direct');

    expect(sow).toBeDefined();
    expect(formatIsoDate(sow!.window_end)).toBe(RADISH_SPRING_BAND_ENDS);
    // The whole of the closing day and not one hour more.
    expect(windowHours(sow!)).toBe(HOURS_PER_DAY);
    expect(sow?.window_clamped_to_band).toBe(true);
  });

  it('hands straight over to the second window, on a crop sown at intervals', async () => {
    // The day after, and the job is still offered because radish's two windows
    // abut. It is the second one being read rather than the first, which the
    // justification says: only a sowing counted back from the frost cites the
    // record's own claim that it has one.
    const context = await dayIn('2027-06-03', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const sow = candidateOf(context, 'sow.direct');

    expect(sow).toBeDefined();
    expect(sow?.justification.crop_fields).toContain('sowing.late_sowing_habit');
    expect(sow!.window_end.getTime()).toBeLessThanOrEqual(
      parseIsoDate(RADISH_LATE_BAND_ENDS).getTime(),
    );
  });

  it('holds instead where the crop is sown once and its windows do not meet', async () => {
    // Lettuce, whose record says `single_sowing`, on the day after its own band
    // shuts. Nothing about the clamp put this hold here: it is the handover
    // between the two windows a crop has, and this is a crop that has a stretch
    // in between.
    const dayAfter = formatIsoDate(addDays(parseIsoDate(LETTUCE_SPRING_BAND_CLOSES), 1));
    const context = await dayIn(dayAfter, [planting({ id: 'p1', crop_slug: 'lettuce' })]);
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.family === 'sow.direct')).toBe(false);
    expect(result.held.find((item) => item.family === 'sow.direct')?.reason).toContain(
      `opens on ${LETTUCE_LATE_BAND_OPENS}`,
    );
  });
});

describe('the late sowing window, whose close is the harder deadline of the two', () => {
  it('clamps the job to the last day a sowing still reaches picking', async () => {
    // The spring band's far end is the curator's own bound. This one is not: a
    // sowing after it is seed spent for nothing, so a window running past it is
    // the worse of the two faults.
    const context = await dayIn(RADISH_LATE_BAND_CLOSES, [
      planting({ id: 'p1', crop_slug: 'radish' }),
    ]);
    const sow = candidateOf(context, 'sow.direct');

    expect(sow).toBeDefined();
    expect(formatIsoDate(sow!.window_end)).toBe(RADISH_LATE_BAND_ENDS);
    expect(windowHours(sow!)).toBe(HOURS_PER_DAY);
    expect(sow?.window_clamped_to_band).toBe(true);
  });

  it('is the end of sowing this crop for the year', async () => {
    const context = await dayIn(RADISH_LATE_BAND_ENDS, [
      planting({ id: 'p1', crop_slug: 'radish' }),
    ]);
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.family === 'sow.direct')).toBe(false);
    expect(result.held.find((item) => item.family === 'sow.direct')?.reason).toContain(
      `had to go in by ${RADISH_LATE_BAND_CLOSES}`,
    );
  });
});

describe('a sowing window with fewer days left in its band than its family floor asks for', () => {
  it('offers the shorter job rather than withholding it', async () => {
    // Three days of band left against a seven day floor. The gardener would
    // rather be told they have three days than be told nothing at all.
    const context = await dayIn('2027-05-30', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const sow = candidateOf(context, 'sow.direct');

    expect(sow).toBeDefined();
    expect(formatIsoDate(sow!.window_end)).toBe(RADISH_SPRING_BAND_ENDS);
    expect(windowHours(sow!)).toBeLessThan(WINDOW_BOUNDS_BY_FAMILY['sow.direct'].minHours);
    expect(sow?.window_clamped_to_band).toBe(true);
  });

  it('is released by the validator, floor and all', async () => {
    const context = await dayIn('2027-05-30', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);

    expect(validated.some((row) => row.family === 'sow.direct')).toBe(true);
  });

  it('is rejected the moment it stops claiming the band cut it short', async () => {
    // The waiver is a claim the candidate makes, not a hole in the floor. Strip
    // the claim and the same window is refused, which is what stops a rule
    // shipping a two day sowing window for any other reason.
    const context = await dayIn('2027-05-30', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const sow = candidateOf(context, 'sow.direct');
    const { judged } = validateCandidates(context, [{ ...sow!, window_clamped_to_band: false }]);

    expect(judged[0]?.status).toBe('rejected');
    expect(judged[0]?.reason).toContain('must be 168 to 504 hours');
  });

  it('holds the waived floor to the one number that states the decision', () => {
    // Zero, meaning the clamp wins outright and the job is offered with whatever
    // is left of the band. Raising this is a decision to let crops lose sowings
    // they could still make, and this is the test that makes it look like one.
    expect(MIN_BAND_CLAMPED_WINDOW_HOURS).toBe(0);
  });
});

/** Sweeps every day of a band and reports what the sowing job did on each. */
function sweep(
  base: GenerationContext,
  from: string,
  to: string,
): { offered: number; days: number; latest: number } {
  const days = differenceInDays(parseIsoDate(from), parseIsoDate(to));
  let offered = 0;
  let latest = 0;
  for (let offset = 0; offset <= days; offset += 1) {
    const date = formatIsoDate(addDays(parseIsoDate(from), offset));
    const sow = candidateOf(
      { ...base, at: parseIsoDate(date), forecast: forecastFrom([date]) },
      'sow.direct',
    );
    if (sow === undefined) continue;
    offered += 1;
    latest = Math.max(latest, sow.window_end.getTime());
  }
  return { offered, days, latest };
}

describe('every day of a sowing band', () => {
  it('carries a due date inside the spring band, from the day it opens to the day it shuts', async () => {
    const base = await contextAt('2027-03-24', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const { offered, days, latest } = sweep(base, '2027-03-24', RADISH_SPRING_BAND_CLOSES);

    expect(latest).toBeLessThanOrEqual(parseIsoDate(RADISH_SPRING_BAND_ENDS).getTime());
    // Every day of the band still offers the job, so nothing was lost to the clamp.
    expect(offered).toBe(days + 1);
  });

  it('does the same across the late band', async () => {
    const base = await contextAt(RADISH_LATE_BAND_OPENS, [
      planting({ id: 'p1', crop_slug: 'radish' }),
    ]);
    const { offered, days, latest } = sweep(base, RADISH_LATE_BAND_OPENS, RADISH_LATE_BAND_CLOSES);

    expect(latest).toBeLessThanOrEqual(parseIsoDate(RADISH_LATE_BAND_ENDS).getTime());
    expect(offered).toBe(days + 1);
  });
});

describe('the other three families whose window comes from a band', () => {
  it('clamps a sowing under cover to the day the indoor band shuts', async () => {
    const context = await dayIn('2027-03-30', [planting({ id: 'p1', crop_slug: 'cherry-tomato' })]);
    const sow = candidateOf(context, 'sow.indoor');

    expect(sow).toBeDefined();
    expect(formatIsoDate(sow!.window_end)).toBe('2027-04-01');
    expect(windowHours(sow!)).toBeLessThan(WINDOW_BOUNDS_BY_FAMILY['sow.indoor'].minHours);
    expect(sow?.window_clamped_to_band).toBe(true);
    expect(formatIsoDate(addDays(parseIsoDate(TOMATO_INDOOR_BAND_CLOSES), 1))).toBe('2027-04-01');
  });

  it('clamps the next succession sowing to the day the chain has to stop', async () => {
    // Sown 20 August, so the next batch falls due on the 30th, which is the last
    // day radish may be sown here at all. The interval would ask for ten days.
    // The chain runs that far because the crop's late window does: bounded on
    // the curated band instead, it stopped on 2 June.
    const context = await dayIn(RADISH_LATE_BAND_CLOSES, [sownOn('2027-08-20')]);
    const sow = candidateOf(context, 'sow.succession');

    expect(sow).toBeDefined();
    expect(formatIsoDate(sow!.window_end)).toBe(RADISH_LATE_BAND_ENDS);
    expect(windowHours(sow!)).toBe(HOURS_PER_DAY);
    expect(sow?.window_clamped_to_band).toBe(true);
  });

  it('clamps getting hold of something to the day it has to be in hand', async () => {
    // One day before the seed has to be here, against a three day floor.
    const context = await dayIn('2027-03-09', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const acquire = candidateOf(context, 'acquire');

    expect(acquire).toBeDefined();
    expect(formatIsoDate(acquire!.window_end)).toBe('2027-03-11');
    expect(windowHours(acquire!)).toBeLessThan(WINDOW_BOUNDS_BY_FAMILY.acquire.minHours);
    expect(acquire?.window_clamped_to_band).toBe(true);
    expect(formatIsoDate(addDays(parseIsoDate(RADISH_SEED_BY), 1))).toBe('2027-03-11');
  });
});

describe('planting out, which has no band to outlive', () => {
  it('keeps its family window however long after the planting-out date it is offered', async () => {
    // The evidence that the fault is not general to every dated family.
    // `plantOutDate` reads one figure, `transplant_weeks_relative_to_last_frost`
    // at its minimum, and returns a single date: the first day the plants may go
    // out. Nothing closes it, and `transplantHold` gates only on that date not
    // having arrived, never on it having passed. So there is no band for the
    // window to run past, on the day the plants become ready or a month later.
    const ready: Partial<Planting> & Pick<Planting, 'id' | 'crop_slug'> = {
      id: 'p1',
      crop_slug: 'cherry-tomato',
      quantity: 3,
      source: 'seedling',
      status: 'active',
      current_stage_key: 'seedling',
      hardening_off_days_done: 14,
      last_hardened_off_on: '2027-05-04',
    };
    const onTheDay = await dayIn('2027-05-05', [planting(ready)]);
    const aMonthLate = await dayIn('2027-06-05', [
      planting({ ...ready, last_hardened_off_on: '2027-06-04' }),
    ]);

    const first = candidateOf(onTheDay, 'transplant');
    const second = candidateOf(aMonthLate, 'transplant');

    // The week the rule asks for, unbounded by anything but its family, on both days.
    expect(windowHours(first!)).toBe(TRANSPLANT_REQUESTED_DAYS * HOURS_PER_DAY);
    expect(windowHours(second!)).toBe(TRANSPLANT_REQUESTED_DAYS * HOURS_PER_DAY);
    expect(first?.window_clamped_to_band).toBeUndefined();
    expect(second?.window_clamped_to_band).toBeUndefined();
  });
});
