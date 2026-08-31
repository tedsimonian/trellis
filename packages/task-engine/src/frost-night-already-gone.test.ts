import { addDays, formatIsoDate, parseIsoDate, type Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { confirmationsDue } from './confirm.js';
import { frostNightHasGone } from './weather-supersession.js';
import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { validateCandidates } from './validate.js';
import {
  APRIL_DATES,
  METRIC_UNITS,
  contextAt,
  forecastFrom,
  planting,
} from './fixtures.test-helper.js';

/**
 * A frost card whose night has gone, and what a later pass may do about it.
 *
 * The card is offered up to three nights before the frost and its window closes
 * at the UTC end of the frosty day, so on the morning after there is a card in
 * the open set about a night nobody can act on any more. Two things must happen
 * to it and neither may depend on where the garden is: it stays, because the
 * gardener may have covered the plants and the confirmation question has not
 * been asked yet, and it stops blocking the warning about the next frost.
 *
 * The pass instant is what made that offset-dependent. It runs at five where
 * the garden is, and the window it is compared against ends at a UTC midnight,
 * so the two readings crossed at UTC+5. Both readings are calendar dates on the
 * garden's own calendar now, which is what these offsets prove.
 */

/** Milliseconds in one hour, for placing a pass instant at a stated UTC offset. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/** Milliseconds in one day, for walking the mornings after a window closes. */
const MILLISECONDS_PER_DAY = 24 * MILLISECONDS_PER_HOUR;

/**
 * The offsets a garden's own morning is read at.
 *
 * The western pair were always right, UTC+5 is where the pass instant lands
 * exactly on the window's end, and the eastern pair are where both halves of
 * this were wrong. Plus fourteen is the furthest any garden can be.
 */
const OFFSETS_HOURS = [-8, -7, 0, 5, 9, 14] as const;

/** The garden's own day every pass here runs on. */
const PASS_DAY = '2027-04-15';

/** The UTC end of the night before that day, which is last night's window end. */
const LAST_NIGHT_ENDS = new Date('2027-04-15T00:00:00Z');

/** Well before any of it, so last night's card has an ordinary window. */
const LAST_NIGHT_OPENED = new Date('2027-04-13T00:00:00Z');

/** Five in the garden's own morning, which is when the daily cron plans it. */
function morningPassAt(day: string, offsetHours: number): Date {
  return new Date(Date.parse(`${day}T05:00:00Z`) - offsetHours * MILLISECONDS_PER_HOUR);
}

/** A garden of one tender plant with a frost two nights out, at a stated offset. */
async function frostyMorning(offsetHours: number) {
  const at = morningPassAt(PASS_DAY, offsetHours);
  const context = await contextAt(
    PASS_DAY,
    [planting({ id: 'p1', crop_slug: 'basil', status: 'active', current_stage_key: 'vegetative' })],
    {
      at,
      today: PASS_DAY,
      forecast: forecastFrom(APRIL_DATES, [
        {},
        {},
        { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
      ]),
    },
  );
  const { candidates } = generateCandidates(context);
  return { at, context, candidates };
}

describe('the night a frost card is about, read on the garden calendar', () => {
  for (const offsetHours of OFFSETS_HOURS) {
    const label = `UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`;

    it(`knows last night's card is spent at ${label}`, async () => {
      const { at, candidates } = await frostyMorning(offsetHours);
      const frost = candidates.find((candidate) => candidate.family === 'frost.protect');
      const lastNight: Task = {
        ...synthesise(frost!, at, METRIC_UNITS),
        id: 'task-frost-last-night',
        window_start: LAST_NIGHT_OPENED,
        window_end: LAST_NIGHT_ENDS,
      };

      expect(frostNightHasGone(lastNight, PASS_DAY)).toBe(true);
    });

    it(`releases the warning about the next frost beside it at ${label}`, async () => {
      // Without the carve-out in `rejectForDuplicate` this is where a garden
      // east of UTC+5 lost its warning outright: the pass instant is still
      // inside last night's window there, so the two overlap and the fresh
      // candidate is refused as a duplicate of a card about a different night.
      const { at, context, candidates } = await frostyMorning(offsetHours);
      const frost = candidates.find((candidate) => candidate.family === 'frost.protect');
      const lastNight: Task = {
        ...synthesise(frost!, at, METRIC_UNITS),
        id: 'task-frost-last-night',
        window_start: LAST_NIGHT_OPENED,
        window_end: LAST_NIGHT_ENDS,
      };

      const { validated } = validateCandidates({ ...context, openTasks: [lastNight] }, candidates);

      expect(validated.some((candidate) => candidate.family === 'frost.protect')).toBe(true);
    });

    it(`still refuses a second card about the night the open one names at ${label}`, async () => {
      // The carve-out is about a night that has gone and nothing wider. A card
      // for the same night is still a duplicate, which is what keeps one
      // warning per night rather than one per pass of a cold snap.
      const { at, context, candidates } = await frostyMorning(offsetHours);
      const frost = candidates.find((candidate) => candidate.family === 'frost.protect');
      const sameNight: Task = { ...synthesise(frost!, at, METRIC_UNITS), id: 'task-frost-open' };

      const { validated } = validateCandidates({ ...context, openTasks: [sameNight] }, candidates);

      expect(validated.some((candidate) => candidate.family === 'frost.protect')).toBe(false);
    });
  }

  it('says nothing about a job that is not a frost card', async () => {
    // Keyed on the frost templates rather than on the window, so a watering job
    // whose window closed yesterday is left to the checks that already own it.
    const { at, candidates } = await frostyMorning(0);
    const watering = candidates.find((candidate) => candidate.family.startsWith('water.'));
    const closed: Task = {
      ...synthesise(watering!, at, METRIC_UNITS),
      window_start: LAST_NIGHT_OPENED,
      window_end: LAST_NIGHT_ENDS,
    };

    expect(frostNightHasGone(closed, PASS_DAY)).toBe(false);
  });

  it('says nothing about a stored card naming a template the catalogue dropped', async () => {
    // Asked of every open task before anything in a pass is written, so a row
    // naming a retired template must answer rather than raise. That is the
    // whole reason it reads a set of identifiers and not `familyOf`.
    const { at, candidates } = await frostyMorning(0);
    const frost = candidates.find((candidate) => candidate.family === 'frost.protect');
    const retired: Task = {
      ...synthesise(frost!, at, METRIC_UNITS),
      template_id: 'frost.protect.a_template_that_was_removed',
      window_end: LAST_NIGHT_ENDS,
    };

    expect(() => frostNightHasGone(retired, PASS_DAY)).not.toThrow();
    expect(frostNightHasGone(retired, PASS_DAY)).toBe(false);
  });
});

/**
 * How many mornings after the window closes the question can be raised on.
 *
 * `CONFIRMATION_GRACE_DAYS_BY_FAMILY` opens the band and
 * `CONFIRMATION_WINDOW_DAYS` closes it, and the walk below covers the whole of
 * it rather than naming one morning. Which morning it lands on used to move
 * with the offset, because `askableNow` counted the grace from the pass
 * instant against a window end placed at a UTC midnight; it counts from the
 * garden's own day now, so the same morning answers at every offset. What must
 * not move is whether the question is asked at all.
 */
const MORNINGS_THE_QUESTION_CAN_BE_ASKED_ON = 5;

describe('the question about a night nobody answered', () => {
  for (const offsetHours of OFFSETS_HOURS) {
    const label = `UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`;

    it(`is still asked about last night's frost at ${label}`, async () => {
      // The card was not retired, so it is still a job nobody answered and the
      // confirmation reaches it. Retiring it is what took this away: a task the
      // pass has cancelled is no longer unanswered, so the question about
      // whether the gardener covered the plants was never put.
      const { at, context, candidates } = await frostyMorning(offsetHours);
      const frost = candidates.find((candidate) => candidate.family === 'frost.protect');
      const lastNight: Task = {
        ...synthesise(frost!, at, METRIC_UNITS),
        id: 'task-frost-last-night',
        window_start: LAST_NIGHT_OPENED,
        window_end: LAST_NIGHT_ENDS,
      };

      // Both readings of the morning move together, because that is what a
      // real pass does: the cron fires a day later and the edge derives the
      // garden's own day from that instant. Advancing the instant alone would
      // be asking the engine about a day it was told it was not standing on.
      const asked = Array.from(
        { length: MORNINGS_THE_QUESTION_CAN_BE_ASKED_ON },
        (_unused, morning) =>
          confirmationsDue({
            ...context,
            at: new Date(at.getTime() + morning * MILLISECONDS_PER_DAY),
            today: formatIsoDate(addDays(parseIsoDate(PASS_DAY), morning)),
            openTasks: [lastNight],
            unanswered: [lastNight],
          }),
      );

      expect(asked.some((due) => due.some((request) => request.missed.id === lastNight.id))).toBe(
        true,
      );
    });
  }
});
