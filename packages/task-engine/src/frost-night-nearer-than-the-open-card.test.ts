import { lastUsableDate, type Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { runDay, type DayInput } from './replay.js';
import { synthesise } from './synthesise.js';
import { METRIC_UNITS, contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * A frost that arrives nearer than the card the gardener is already holding.
 *
 * One frost card now spans every night of a warning, so a card raised for
 * Saturday's frost is open across Thursday and Friday too. When a colder
 * forecast then puts a frost on Friday night, the fresh candidate overlaps that
 * open card and `rejectForDuplicate` refused it as a duplicate.
 *
 * Nothing else got past it, because the gardener had answered the first card:
 * `replaceableIn` deliberately keeps an answered card out of what a supersession
 * may replace, so `supersededFrostTasks` proposed nothing and the stale card
 * stayed in the open set doing the refusing. The day then carried no warning at
 * all about a frost that night, with no error and no held reason a gardener
 * could read.
 *
 * This is the phone's path and the phone's alone. The scheduled pass never
 * holds an answered card, because `readOpenTasks` filters on
 * `status = 'released'`.
 *
 * The offsets are here for the reason they are in
 * `frost-night-already-gone.test.ts`: whether one night is before another must
 * not depend on where the garden is. Both nights are read as calendar dates
 * through `lastUsableDate`, so the pass instant moving across the day cannot
 * change the answer.
 */

/** Milliseconds in one hour, for placing a pass instant at a stated UTC offset. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * The offsets a garden's own morning is read at.
 *
 * The same sweep `frost-night-already-gone.test.ts` walks, so one frost claim is
 * never proved over a narrower world than its neighbour.
 */
const OFFSETS_HOURS = [-8, -7, 0, 5, 9, 14] as const;

/** The morning the gardener is first warned, and answers. */
const FIRST_DAY = '2027-04-15';

/** The morning the nearer frost enters the forecast. */
const SECOND_DAY = '2027-04-16';

/** The night the first card is about, two out from `FIRST_DAY` and inside the high band's lookahead of 2. */
const FAR_NIGHT = '2027-04-17';

/** A forecast row cold enough for the high band, which is what `PROTECTIVE_FROST_BANDS` acts on. */
const HARD_FROST = { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 } as const;

/** Five in the garden's own morning, which is when the daily cron plans it. */
function morningPassAt(date: string, offsetHours: number): Date {
  return new Date(Date.parse(`${date}T05:00:00Z`) - offsetHours * MILLISECONDS_PER_HOUR);
}

/** The seven forecast rows a pass on `from` reads, with one row overridden. */
function forecastFromDay(from: string, frostOn: string) {
  const dates = Array.from({ length: 7 }, (_unused, ahead) =>
    new Date(Date.parse(`${from}T00:00:00Z`) + ahead * 24 * MILLISECONDS_PER_HOUR)
      .toISOString()
      .slice(0, 'YYYY-MM-DD'.length),
  );
  return forecastFrom(
    dates,
    dates.map((date) => (date === frostOn ? { ...HARD_FROST } : {})),
  );
}

/** One tender plant standing outdoors, which is what a frost card is raised for. */
const TENDER_PLANT = planting({
  id: 'p1',
  crop_slug: 'basil',
  status: 'active',
  current_stage_key: 'vegetative',
});

/** One day of the phone's own replay, at a stated offset. */
async function replayDay(
  date: string,
  frostOn: string,
  offsetHours: number,
  openTasks: readonly Task[],
  answered: ReadonlySet<string>,
) {
  const at = morningPassAt(date, offsetHours);
  const context = await contextAt(date, [TENDER_PLANT], {
    at,
    today: date,
    forecast: forecastFromDay(date, frostOn),
  });
  const input: DayInput = { ...context, answered, openTasks, releasedThisWeek: 0 };
  return { at, outcome: runDay(input) };
}

describe('a frost card for a nearer night than the one already answered', () => {
  for (const offsetHours of OFFSETS_HOURS) {
    const label = `UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`;

    it(`is handed to the gardener at ${label}`, async () => {
      const warned = await replayDay(FIRST_DAY, FAR_NIGHT, offsetHours, [], new Set());
      const firstCard = warned.outcome.released.find(
        (candidate) => candidate.family === 'frost.protect',
      );
      expect(firstCard).toBeDefined();
      expect(lastUsableDate(firstCard!)).toBe(FAR_NIGHT);

      // The gardener covers the plants and presses Done. The phone holds an
      // answered card open until its own window shuts, which is what stops the
      // job being asked for again tomorrow morning, so it is still in the open
      // set on the second day.
      const held: Task = {
        ...synthesise(firstCard!, warned.at, METRIC_UNITS),
        id: 'task-frost-answered',
      };

      const tonight = await replayDay(
        SECOND_DAY,
        SECOND_DAY,
        offsetHours,
        [held],
        new Set([held.id]),
      );
      const secondCard = tonight.outcome.released.find(
        (candidate) => candidate.family === 'frost.protect',
      );

      expect(secondCard).toBeDefined();
      expect(lastUsableDate(secondCard!)).toBe(SECOND_DAY);
    });

    it(`still refuses a second card about the night the open one names at ${label}`, async () => {
      // The carve-out is about a nearer night and nothing wider. A candidate
      // for the night the open card already names is still a duplicate, which
      // is what keeps one warning per night rather than one per pass.
      const warned = await replayDay(FIRST_DAY, FAR_NIGHT, offsetHours, [], new Set());
      const firstCard = warned.outcome.released.find(
        (candidate) => candidate.family === 'frost.protect',
      );
      const held: Task = {
        ...synthesise(firstCard!, warned.at, METRIC_UNITS),
        id: 'task-frost-answered',
      };

      const again = await replayDay(SECOND_DAY, FAR_NIGHT, offsetHours, [held], new Set([held.id]));

      expect(again.outcome.released.some((candidate) => candidate.family === 'frost.protect')).toBe(
        false,
      );
    });
  }

  it('leaves a card about a later night refusing nothing it should refuse', async () => {
    // The question is one-directional on purpose, so an open card about a
    // nearer night still suppresses a candidate for a later one. That case
    // costs a day of notice rather than the warning: the nearer card leaves the
    // open set when its own window ends and the later candidate comes out then.
    const warned = await replayDay(FIRST_DAY, FIRST_DAY, 0, [], new Set());
    const nearCard = warned.outcome.released.find(
      (candidate) => candidate.family === 'frost.protect',
    );
    expect(nearCard).toBeDefined();
    const held: Task = { ...synthesise(nearCard!, warned.at, METRIC_UNITS), id: 'task-frost-near' };

    const later = await replayDay(FIRST_DAY, FAR_NIGHT, 0, [held], new Set([held.id]));

    expect(later.outcome.released.some((candidate) => candidate.family === 'frost.protect')).toBe(
      false,
    );
  });

  it('says nothing about a job that is not a frost card', async () => {
    // Keyed on the frost templates, so an ordinary job whose window closes
    // later than today's candidate is left to the duplicate check that already
    // owns it.
    const warned = await replayDay(FIRST_DAY, FAR_NIGHT, 0, [], new Set());
    const watering = warned.outcome.released.find((candidate) =>
      candidate.family.startsWith('water.'),
    );
    expect(watering).toBeDefined();
    const open: Task = { ...synthesise(watering!, warned.at, METRIC_UNITS), id: 'task-water' };

    const again = await replayDay(FIRST_DAY, FAR_NIGHT, 0, [open], new Set([open.id]));

    expect(again.outcome.released.some((candidate) => candidate.family === watering!.family)).toBe(
      false,
    );
  });
});
