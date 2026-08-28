import { describe, expect, it } from 'vitest';

import { generateCandidates } from './generate.js';
import { APRIL_DATES, contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * Which day a heat run starts on, read on the garden's own calendar.
 *
 * The daily cron plans at five where the bed is standing, so the instant it runs
 * at is a different UTC date from the garden's own day for half the world. A
 * forecast row is keyed on the garden's date, so counting a run's distance from
 * the instant reads a day short west of UTC and reads correctly east of it.
 *
 * That cost two things and both are here. The urgency ladder turns at
 * `HEAT_INTERRUPT_LEAD_DAYS`, so a run two days out took the imminent band that
 * wakes a gardener where the approaching one is right. And the lookahead turns
 * at `HEAT_RUN_LOOKAHEAD_DAYS`, so a run four days out was offered rather than
 * held. The shade window lost a day behind both of them.
 *
 * Every claim below is made at six offsets rather than at one, because an answer
 * that depends on where the garden is is the defect itself. Nothing here reads
 * the machine's own zone: the offset is applied to the pass instant by hand and
 * the garden's day is stated.
 */

/** Milliseconds in one hour, for placing a pass instant at a stated UTC offset. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/** Hours in a day, for stating a window's length in the unit the reader thinks in. */
const HOURS_PER_DAY = 24;

/**
 * The offsets a garden's own morning is read at.
 *
 * The western three are where the instant falls after the garden's own midnight
 * and the reading ran a day short; UTC+0 is the boundary; the eastern pair were
 * always right. Minus eight and plus fourteen are the two ends of the range any
 * garden can sit in.
 */
const OFFSETS_HOURS = [-8, -6, -1, 0, 9, 14] as const;

/** The garden's own day every pass here runs on. */
const PASS_DAY = '2027-04-15';

/** Five in the garden's own morning, which is when the daily cron plans it. */
function morningPassAt(offsetHours: number): Date {
  return new Date(Date.parse(`${PASS_DAY}T05:00:00Z`) - offsetHours * MILLISECONDS_PER_HOUR);
}

/** A week whose maxima are stated day by day, dull everywhere else. */
function hotWeek(maxima: readonly number[]) {
  return forecastFrom(
    APRIL_DATES,
    APRIL_DATES.map((_date, index) => ({ temperature_max_c: maxima[index] ?? 15 })),
  );
}

/** One radish standing in an open bed, planned at five in a stated offset's morning. */
async function heatOn(offsetHours: number, maxima: readonly number[]) {
  const context = await contextAt(
    PASS_DAY,
    [
      planting({
        id: 'p1',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'vegetative',
      }),
    ],
    { at: morningPassAt(offsetHours), today: PASS_DAY, forecast: hotWeek(maxima) },
  );
  const { candidates, held } = generateCandidates(context);
  return {
    candidate: candidates.find((item) => item.family === 'heat.protect'),
    hold: held.find((item) => item.family === 'heat.protect'),
  };
}

describe('the day a heat run starts, read on the garden calendar', () => {
  for (const offsetHours of OFFSETS_HOURS) {
    const label = `UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`;

    it(`gives a run two days out the approaching band at ${label}`, async () => {
      // Read off the instant this was one day out west of UTC, which is inside
      // the interrupt lead, so the gardener was woken for a run they had two
      // whole days to put a cloth up for.
      const { candidate } = await heatOn(offsetHours, [15, 15, 28, 30]);

      expect(candidate?.urgency).toBe(4);
    });

    it(`gives a run one day out the interrupt band at ${label}`, async () => {
      // The other side of the same boundary, so the correction cannot have been
      // made by moving every run down a band.
      const { candidate } = await heatOn(offsetHours, [15, 28, 30]);

      expect(candidate?.urgency).toBe(5);
    });

    it(`holds a run four days out, and says four, at ${label}`, async () => {
      // The lookahead is three days. Read off the instant this measured three
      // west of UTC and the card went out a day early, with the held reason it
      // would have printed naming the wrong figure too.
      const { candidate, hold } = await heatOn(offsetHours, [15, 15, 15, 15, 28, 30]);

      expect(candidate).toBeUndefined();
      expect(hold?.reason).toContain('which is 4 days out');
    });

    it(`asks for shade over the whole spell at ${label}`, async () => {
      // The run starts on 17 April and the forecast still holds the crop above
      // its onset on 18 April, which is three days from the pass, so the cloth
      // stands for four: the three days to the last hot one and the whole of
      // that day. Read off the instant it was three days west of UTC, which
      // took the closing day off the gardener.
      const { candidate } = await heatOn(offsetHours, [15, 15, 28, 30]);
      const hours =
        ((candidate?.window_end.getTime() ?? 0) - (candidate?.window_start.getTime() ?? 0)) /
        MILLISECONDS_PER_HOUR;

      expect(hours).toBe(4 * HOURS_PER_DAY);
    });
  }
});
