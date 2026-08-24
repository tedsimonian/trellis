import { addDays, dayAndShortMonth, formatIsoDate, parseIsoDate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { METRIC_UNITS, contextAt, planting } from './fixtures.test-helper.js';

/*
 * A gardener who joins mid-season, and the seed they were never told to buy.
 *
 * `sowingOpensFor` read the day a sowing window opens and never the day it
 * shuts, so a chance already under way counted as gone. Somebody who set their
 * garden up in June had every acquisition date behind them on their first
 * morning: the sowing stood on the list and the seed job that funds it was
 * silent for the rest of the window.
 *
 * The dates below are the real Minneapolis ones, worked once here. The average
 * last frost is 21 April and the ninth-in-ten date is 3 May. Radish sows
 * outdoors four weeks before the average, so 24 March, and its curated band
 * shuts on 2 June. Radish is sown at an interval, so its late window opens the
 * day the band shuts and runs to the last sowing that still matures before the
 * frost, which is 30 August.
 */

/** The day the radish sowing window opens. */
const RADISH_SOWS_ON = '2027-03-24';

/** Fourteen days before it: the last day of the lead-time promise. */
const RADISH_SEED_BY = '2027-03-10';

/** Twenty eight days before it: the first day the task is offered. */
const RADISH_LIST_OPENS = '2027-02-24';

/** The day the curated spring band shuts, which the late window opens on. */
const RADISH_SPRING_CLOSES = '2027-06-02';

/** The last day a radish sowing still reaches picking before the frost. */
const RADISH_LAST_SOWING = '2027-08-30';

/** A day well inside the spring band, which is the case this whole file is about. */
const MID_SPRING_BAND = '2027-04-20';

/** A day after every radish sowing window has shut. */
const AFTER_EVERY_WINDOW = '2027-09-01';

/** Basil under cover opens on 22 March and shuts on 5 April. */
const BASIL_INDOOR_CLOSES = '2027-04-05';

/** Every acquisition candidate a pass produced, in generation order. */
function acquisitions(context: GenerationContext) {
  return generateCandidates(context).candidates.filter(
    (candidate) => candidate.family === 'acquire',
  );
}

/** The one seed candidate a pass produced, whichever of the two templates it took. */
function seedOf(context: GenerationContext) {
  return acquisitions(context).find((candidate) => candidate.rule_id === 'acquire.seed');
}

/** Every reason an acquisition rule gave for producing nothing. */
function acquisitionHolds(context: GenerationContext): readonly string[] {
  return generateCandidates(context)
    .held.filter((item) => item.family === 'acquire')
    .map((item) => item.reason);
}

/** One radish planting, still to go in, with nothing said about the seed. */
function radishBed() {
  return [planting({ id: 'p1', crop_slug: 'radish' })];
}

/** What the seed job looked like on one day: its template and the date it names. */
interface SeedOnADay {
  readonly date: string;
  readonly templateId: string | null;
  readonly neededBy: string | null;
  readonly sowingOffered: boolean;
}

/** The seed job and the sowing job, on every day of a stretch. */
async function seedAcross(from: string, to: string): Promise<readonly SeedOnADay[]> {
  const rows: SeedOnADay[] = [];
  const last = parseIsoDate(to);
  for (let at = parseIsoDate(from); at.getTime() <= last.getTime(); at = addDays(at, 1)) {
    const date = formatIsoDate(at);
    const context = await contextAt(date, radishBed());
    const { candidates } = generateCandidates(context);
    const seed = candidates.find((candidate) => candidate.rule_id === 'acquire.seed');
    rows.push({
      date,
      templateId: seed?.template_id ?? null,
      neededBy: seed === undefined ? null : String(seed.slot_values['needed_by']),
      sowingOffered: candidates.some((candidate) => candidate.family === 'sow.direct'),
    });
  }
  return rows;
}

describe('a gardener who joins while the sowing window is open', () => {
  it('is offered the sowing and is also told to get the seed for it', async () => {
    // The whole fault, as one assertion. On 20 April a Minneapolis radish bed
    // is a month into its sowing window: the product offers the sowing, and
    // until 20 August 2026 it never once mentioned the seed.
    const context = await contextAt(MID_SPRING_BAND, radishBed());
    const { candidates } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'sow.direct')).toBe(true);
    expect(candidates.some((candidate) => candidate.rule_id === 'acquire.seed')).toBe(true);
  });

  it('dates the seed against the day the sowing window shuts', async () => {
    const context = await contextAt(MID_SPRING_BAND, radishBed());
    const seed = seedOf(context);

    expect(seed?.template_id).toBe('acquire.seed.sowing_open');
    expect(seed?.slot_values['needed_by']).toBe(dayAndShortMonth(RADISH_SPRING_CLOSES));
  });

  it('moves on to the late window once the spring band has shut', async () => {
    // Radish is sown at an interval, so #205 opens its late window on the day
    // the band shuts. The seed follows the chance the gardener has rather than
    // the one they have just lost.
    const context = await contextAt('2027-06-15', radishBed());
    const seed = seedOf(context);

    expect(seed?.template_id).toBe('acquire.seed.sowing_open');
    expect(seed?.slot_values['needed_by']).toBe(dayAndShortMonth(RADISH_LAST_SOWING));
  });

  it('never says the window is about to open, because it is already open', async () => {
    const context = await contextAt(MID_SPRING_BAND, radishBed());
    const seed = seedOf(context);
    const task = synthesise(seed!, parseIsoDate(MID_SPRING_BAND), METRIC_UNITS);

    expect(task.card_body).toContain(dayAndShortMonth(RADISH_SPRING_CLOSES));
    expect(task.card_body).not.toContain('opens soon after');
    expect(task.instructions).not.toContain('the day the sowing job appears');
  });

  it('speaks for the chance still open rather than the next one to start', async () => {
    // Basil is sown under cover from 22 March to 5 April and outdoors from 3
    // May. On 23 March the indoor sowing is on the list, so that is the job the
    // seed is for. Reading the opening alone skipped it for the May date and
    // left thirteen days of an unfunded sowing job.
    const context = await contextAt('2027-03-23', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const seed = seedOf(context);

    expect(seed?.template_id).toBe('acquire.seed.sowing_open');
    expect(seed?.slot_values['needed_by']).toBe(dayAndShortMonth(BASIL_INDOOR_CLOSES));
  });
});

describe('a gardener who was here before the window opened', () => {
  it('gets the same task on the same days, up to the day the sowing appears', async () => {
    const rows = await seedAcross(RADISH_LIST_OPENS, RADISH_SEED_BY);

    // Every day of the lead time: the front-running template, and the deadline
    // that template was built on. Nothing in this stretch moved.
    expect(rows).toHaveLength(15);
    for (const row of rows) {
      expect(row.templateId).toBe('acquire.seed');
      expect(row.neededBy).toBe(dayAndShortMonth(RADISH_SEED_BY));
    }
    // And on the last of those days the sowing job is standing beside it, which
    // is what the deadline was a promise about.
    expect(rows.at(-1)?.sowingOffered).toBe(true);
    expect(rows.at(-2)?.sowingOffered).toBe(false);
  });

  it('says nothing at all before the lead time begins', async () => {
    const context = await contextAt('2027-02-23', radishBed());

    expect(seedOf(context)).toBeUndefined();
    expect(acquisitionHolds(context).join(' ')).toContain(RADISH_LIST_OPENS);
  });

  it('opens the whole lead time before the sowing, exactly as it always did', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, radishBed());
    const seed = seedOf(context);

    expect(formatIsoDate(seed!.window_start)).toBe(RADISH_LIST_OPENS);
    expect(formatIsoDate(seed!.window_end)).toBe(RADISH_SEED_BY);
    expect(acquisitionHolds(context)).toHaveLength(0);
    // The sowing is four weeks out and the lookahead is two, so the seed job is
    // genuinely ahead of the job it feeds rather than merely ahead of the sowing.
    expect(
      generateCandidates(context).held.find((item) => item.family === 'sow.direct')?.reason,
    ).toContain(RADISH_SOWS_ON);
  });

  it('never leaves a day where the sowing stands and the seed does not', async () => {
    const rows = await seedAcross(RADISH_LIST_OPENS, RADISH_LAST_SOWING);
    const unfunded = rows.filter((row) => row.sowingOffered && row.templateId === null);

    expect(unfunded).toEqual([]);
    // And the handover is on one day rather than leaving a gap: the day after
    // the lead-time deadline is the first day of the other template.
    expect(rows.find((row) => row.date === RADISH_SEED_BY)?.templateId).toBe('acquire.seed');
    expect(rows.find((row) => row.date === '2027-03-11')?.templateId).toBe(
      'acquire.seed.sowing_open',
    );
  });
});

describe('a gardener whose sowing window has shut', () => {
  it('is not told to buy seed for a sowing that can no longer happen', async () => {
    const context = await contextAt(AFTER_EVERY_WINDOW, radishBed());

    expect(seedOf(context)).toBeUndefined();
  });

  it('is still offered the seed on the very last day the sowing can go in', async () => {
    const context = await contextAt(RADISH_LAST_SOWING, radishBed());
    const seed = seedOf(context);

    expect(seed?.template_id).toBe('acquire.seed.sowing_open');
    expect(seed?.slot_values['needed_by']).toBe(dayAndShortMonth(RADISH_LAST_SOWING));
  });

  it('names the day the chance closed rather than a delivery date behind it', async () => {
    // Kale is raised under cover and has no outdoor window at all, so its one
    // chance shuts on 17 February and there is nothing after it. The old
    // sentence named 14 days before that window opened, which is a date about
    // the post rather than about the garden.
    const context = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'kale' })]);

    expect(seedOf(context)).toBeUndefined();
    expect(acquisitionHolds(context).join(' ')).toContain(
      'the job the seed was for closed on 2027-02-17',
    );
  });
});

describe('what the gardener has already said, mid-window', () => {
  it('asks for nothing once they have said the seed is here', async () => {
    const context = await contextAt(MID_SPRING_BAND, [
      planting({
        id: 'p1',
        crop_slug: 'radish',
        supply_marks: [{ supply: 'seed', mark: 'have_it' }],
      }),
    ]);

    expect(seedOf(context)).toBeUndefined();
  });

  it('still asks when they said they need it', async () => {
    const context = await contextAt(MID_SPRING_BAND, [
      planting({
        id: 'p1',
        crop_slug: 'radish',
        supply_marks: [{ supply: 'seed', mark: 'need_it' }],
      }),
    ]);

    expect(seedOf(context)?.template_id).toBe('acquire.seed.sowing_open');
  });

  it('still asks when nobody has said, because unknown is not fine', async () => {
    const context = await contextAt(MID_SPRING_BAND, radishBed());

    expect(seedOf(context)?.template_id).toBe('acquire.seed.sowing_open');
  });
});

describe('the fill a container is waiting for', () => {
  it('follows the sowing it is waiting on into the open window', async () => {
    // Fill is dated against the same sowing the seed is, so it had the same
    // fault and takes the same fix. The fixture bed records no fill against it,
    // which is what makes it a container that still needs one.
    const context = await contextAt(MID_SPRING_BAND, radishBed());
    const fill = acquisitions(context).find(
      (candidate) => candidate.rule_id === 'acquire.growing_medium',
    );

    expect(fill?.template_id).toBe('acquire.growing_medium.sowing_open');
    expect(fill?.slot_values['needed_by']).toBe(dayAndShortMonth(RADISH_SPRING_CLOSES));
  });

  it('drops the claim that it is wanted before the first sowing', async () => {
    const context = await contextAt(MID_SPRING_BAND, radishBed());
    const fill = acquisitions(context).find(
      (candidate) => candidate.rule_id === 'acquire.growing_medium',
    );
    const task = synthesise(fill!, parseIsoDate(MID_SPRING_BAND), METRIC_UNITS);

    expect(task.card_body).toContain(dayAndShortMonth(RADISH_SPRING_CLOSES));
    expect(task.card_body).not.toContain('before anything is sown in');
  });
});

describe('the families with no window behind them', () => {
  it('leaves a support on the lead-time deadline, because planting out is one day', async () => {
    // A stake is dated against the day the plant goes in, which `plantOutDate`
    // answers as a single date. There is no far end for the second deadline to
    // read, so this family is untouched: offered to 21 April and held after it.
    const onTime = await contextAt('2027-04-21', [
      planting({ id: 'p1', crop_slug: 'cherry-tomato' }),
    ]);
    const late = await contextAt('2027-04-22', [
      planting({ id: 'p1', crop_slug: 'cherry-tomato' }),
    ]);

    expect(
      acquisitions(onTime).some((candidate) => candidate.template_id === 'acquire.support'),
    ).toBe(true);
    expect(
      acquisitions(late).some((candidate) => candidate.template_id === 'acquire.support'),
    ).toBe(false);
    expect(acquisitionHolds(late).join(' ')).toContain(
      'the stake had to be here by 2027-04-21, which has already passed',
    );
  });
});
