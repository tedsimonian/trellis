import { lastUsableDate, parseIsoDate, type TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { generateCandidates } from './generate.js';
import { APRIL_DATES, contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * Which day a window is placed on, read on the garden's own calendar.
 *
 * Every date this engine reasons about is a calendar day placed at its own UTC
 * midnight: a forecast row, a frost band, a sowing window, and both ends of
 * every task window. `lastUsableDate` reads them back the same way, so a day is
 * a label rather than an instant. The pass's own position has to be stated in
 * that same frame, and `passDay` is what states it.
 *
 * Reading it off `context.at` instead is the defect these offsets prove. The
 * two agree in every replay in this repository, because a walk steps at UTC
 * midnight and hands over the day it built that instant from, and they disagree
 * in `apps/engine`, which runs at a real time of day. So none of this could be
 * caught by a season recording, and none of it is about frost in particular.
 *
 * Nothing here reads the machine's own zone: the offset is applied to the pass
 * instant by hand and the garden's own day is stated beside it.
 */

/** Milliseconds in one hour, for placing a pass instant at a stated UTC offset. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * The offsets a garden's own day is read at.
 *
 * The two western ones are where an evening pass has already crossed the UTC
 * midnight that ends the garden's own day, which is the whole of this defect;
 * UTC+0 is where the two frames coincide; the three eastern ones are where a
 * morning pass has not yet reached it. Minus eight and plus fourteen are the
 * two ends of the range any garden can sit in.
 */
const OFFSETS_HOURS = [-8, -7, 0, 5, 9, 14] as const;

/** The garden's own day every pass here runs on. */
const PASS_DAY = '2027-04-15';

/** Five in the garden's own morning, which is when the daily cron plans it. */
function morningPassAt(day: string, offsetHours: number): Date {
  return new Date(Date.parse(`${day}T05:00:00Z`) - offsetHours * MILLISECONDS_PER_HOUR);
}

/**
 * Eight in the garden's own evening, which is when a forecast change reaches it.
 *
 * `trellis/forecast.changed` fires at whatever instant the forecast moves, so
 * this is an ordinary pass rather than an edge case. West of UTC it is already
 * the next UTC day, which is what used to close a window before it opened.
 */
function eveningPassAt(day: string, offsetHours: number): Date {
  return new Date(Date.parse(`${day}T20:00:00Z`) - offsetHours * MILLISECONDS_PER_HOUR);
}

/** One tender plant in an open bed, with a hard frost on the night of the pass. */
async function frostTonight(at: Date) {
  const context = await contextAt(
    PASS_DAY,
    [planting({ id: 'p1', crop_slug: 'basil', status: 'active', current_stage_key: 'vegetative' })],
    {
      at,
      today: PASS_DAY,
      forecast: forecastFrom(APRIL_DATES, [
        { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
      ]),
    },
  );
  const { candidates, held } = generateCandidates(context);
  return {
    candidates,
    frost: candidates.find((candidate) => candidate.family === 'frost.protect'),
    frostHold: held.find((entry) => entry.family === 'frost.protect'),
  };
}

/** Whether an instant sits exactly on a UTC day boundary, which is where a label sits. */
function isADayBoundary(instant: Date): boolean {
  return instant.toISOString().endsWith('T00:00:00.000Z');
}

describe('a frost card raised by an evening forecast change', () => {
  for (const offsetHours of OFFSETS_HOURS) {
    const label = `UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`;

    it(`is drawn for tonight at ${label}`, async () => {
      // West of UTC this was the card that never came. The window was measured
      // from the pass instant against a day placed at UTC midnight, and by the
      // garden's own evening that midnight had gone, so the window ended before
      // it began and `NO_FROST_WINDOW_LEFT` held the whole card.
      const { frost, frostHold } = await frostTonight(eveningPassAt(PASS_DAY, offsetHours));

      expect(frost).toBeDefined();
      expect(frostHold).toBeUndefined();
    });

    it(`closes that card at the end of the garden's own night at ${label}`, async () => {
      const { frost } = await frostTonight(eveningPassAt(PASS_DAY, offsetHours));

      expect(frost?.window_start.toISOString()).toBe('2027-04-15T00:00:00.000Z');
      expect(frost?.window_end.toISOString()).toBe('2027-04-16T00:00:00.000Z');
      expect(lastUsableDate(frost!)).toBe(PASS_DAY);
    });

    it(`says the same thing about that night in the morning at ${label}`, async () => {
      // The two passes are the same job at the same offset, which is the whole
      // claim: what a card says about a night is a property of the garden's own
      // day and never of the hour the pass happened to run at.
      const morning = await frostTonight(morningPassAt(PASS_DAY, offsetHours));
      const evening = await frostTonight(eveningPassAt(PASS_DAY, offsetHours));

      expect(morning.frost?.window_start).toEqual(evening.frost?.window_start);
      expect(morning.frost?.window_end).toEqual(evening.frost?.window_end);
      expect(morning.frost?.urgency).toBe(evening.frost?.urgency);
    });
  }
});

describe('every window a pass writes', () => {
  for (const offsetHours of OFFSETS_HOURS) {
    const label = `UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`;

    it(`opens and closes on a day boundary at ${label}`, async () => {
      // Not a claim about frost. `windowFor` took the pass instant, so at five
      // in a Chicago morning a one-day job ended at ten in the morning UTC the
      // day after, and `lastUsableDate` named tomorrow for work the replay
      // names today. Every family was a day long in production and exact in the
      // replay, and nothing in a recording could show it.
      const { candidates } = await frostTonight(morningPassAt(PASS_DAY, offsetHours));
      const off = candidates.filter(
        (candidate: TaskCandidate) =>
          !isADayBoundary(candidate.window_start) || !isADayBoundary(candidate.window_end),
      );

      expect(candidates.length).toBeGreaterThan(0);
      expect(off.map((candidate) => candidate.rule_id)).toEqual([]);
    });

    it(`names the same last day as a pass at midnight at ${label}`, async () => {
      const walked = await frostTonight(parseIsoDate(PASS_DAY));
      const evening = await frostTonight(eveningPassAt(PASS_DAY, offsetHours));
      const named = (candidates: readonly TaskCandidate[]) =>
        candidates.map((candidate) => `${candidate.rule_id} ${lastUsableDate(candidate)}`).sort();

      expect(named(evening.candidates)).toEqual(named(walked.candidates));
    });
  }
});

/**
 * The last day a Minneapolis radish still reaches picking before the frost.
 *
 * `last-day-of-a-sowing-window.test.ts` derives the same day from the other
 * side, and asks the two helpers behind it at every hour of it. This asks the
 * generator, which is where a gardener meets the answer.
 */
const LAST_DAY_TO_SOW = '2027-08-30';

/** The week around it, so a forecast covers the day the pass is standing on. */
const AUGUST_DATES: readonly string[] = [
  '2027-08-30',
  '2027-08-31',
  '2027-09-01',
  '2027-09-02',
  '2027-09-03',
  '2027-09-04',
  '2027-09-05',
];

/** One radish nobody has sown yet, in an open bed, on the last day it can go in. */
async function sowingOnTheLastDay(at: Date) {
  const context = await contextAt(
    LAST_DAY_TO_SOW,
    [planting({ id: 'p1', crop_slug: 'radish', status: 'planned', current_stage_key: 'sown' })],
    { at, today: LAST_DAY_TO_SOW, forecast: forecastFrom(AUGUST_DATES) },
  );
  const { candidates } = generateCandidates(context);
  return candidates.find((candidate) => candidate.family === 'sow.direct');
}

describe('a sowing window on the day it closes', () => {
  for (const offsetHours of OFFSETS_HOURS) {
    const label = `UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`;

    it(`is still offered in the garden's own evening at ${label}`, async () => {
      // The residual `AGENTS.md` used to state as standing. Eight gates asked
      // whether a day had gone by comparing the pass instant against a window
      // placed at a UTC midnight, so from the garden's own evening westward the
      // whole of its closing day read as spent: a gardener who could still sow
      // that afternoon was offered nothing, and the shortlist beside it said
      // there was nothing left to sow this year.
      const sowing = await sowingOnTheLastDay(eveningPassAt(LAST_DAY_TO_SOW, offsetHours));

      expect(sowing).toBeDefined();
    });

    it(`is gone the next morning at ${label}`, async () => {
      // The other side of the same boundary, because a gate that never closes
      // is not a gate. The day after is the first day the sowing no longer
      // reaches picking before the frost.
      const context = await contextAt(
        '2027-08-31',
        [planting({ id: 'p1', crop_slug: 'radish', status: 'planned', current_stage_key: 'sown' })],
        {
          at: morningPassAt('2027-08-31', offsetHours),
          today: '2027-08-31',
          forecast: forecastFrom(AUGUST_DATES.slice(1)),
        },
      );
      const { candidates } = generateCandidates(context);

      expect(candidates.some((candidate) => candidate.family === 'sow.direct')).toBe(false);
    });
  }
});
