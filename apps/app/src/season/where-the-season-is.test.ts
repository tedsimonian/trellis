import { describe, expect, it } from 'vitest';

import { addDays } from '../day/calendar';
import { loadSeason, seasonPosition, type Season } from '../day/season';
import { candidateOf, METRIC, seasonOf } from '../day/season.test-helper';
import { bookChrome } from '../diary/book';
import { seasonProgressLine } from '../diary/copy';
import type { AnswerLog } from '../record/answers';
import { seasonSheet } from './sheet';

/**
 * One answer to "where is my season", read from both surfaces that state one.
 *
 * The season sheet has always counted off the climate cell and the diary counted
 * whole weeks from the plan's own first day, and the two are not the same
 * question: the cell is the growing season, and the plan's first day is whenever
 * this device last rebuilt one. Measured on 25 August 2026, a gardener opening
 * both on one morning a year after their plan opened read `week 26 of 26` on the
 * sheet and `54 weeks in` in the book.
 *
 * What is asserted here is the agreement itself, over the real fold both surfaces
 * run, rather than either figure on its own. `sheet.test.ts` and `book.test.ts`
 * each hold their own surface's wording.
 */

/** The seeded climate cell, which is the one both surfaces count against. */
const CLIMATE = loadSeason().climate;

/** A gardener who has answered nothing, so nothing is folded away. */
const NOTHING_ANSWERED: AnswerLog = [];

/** The day after a `YYYY-MM-DD` day, which is where an exclusive window ends. */
function nextDay(date: string): string {
  return addDays(date, 1) ?? date;
}

/** A season holding one job on each day named, released on the day it opens. */
function seasonOfDays(dates: readonly string[]): Season {
  return seasonOf(
    dates.map((date, index) => ({
      date,
      released: [
        candidateOf({
          id: `job-${String(index)}`,
          from: date,
          to: nextDay(date),
          planting: `planting-${String(index)}`,
        }),
      ],
      held: [],
    })),
  );
}

/** What the sheet says about the week, pulled off the line it states it on. */
function sheetWeek(season: Season, date: string): string {
  const { meta } = seasonSheet({
    season,
    date,
    at: new Date(`${date}T07:42:00.000Z`),
    log: NOTHING_ANSWERED,
    units: METRIC,
  });
  const week = /week (\d+) of (\d+)/u.exec(meta);
  if (week === null) throw new Error(`The sheet stated no week: ${meta}`);
  return `${week[1] ?? ''} of ${week[2] ?? ''}`;
}

/**
 * A plan that opened in one spring and is being read in the next.
 *
 * The plan keeps days behind the current season wherever an answer closed one,
 * which `season/trim.ts` states outright, so this really is the shape a returning
 * gardener's own season takes.
 */
const ACROSS_TWO_SPRINGS = seasonOfDays(['2026-08-18', '2026-09-04', '2027-08-12']);

/** The morning that gardener comes back on, which is a year after the plan opened. */
const A_YEAR_ON = '2027-08-12';

describe('where the season is, on the two surfaces that say', () => {
  it('gives one answer on a morning a whole year after the plan opened', () => {
    const { week, weeks } = seasonPosition(ACROSS_TWO_SPRINGS, A_YEAR_ON);
    expect(sheetWeek(ACROSS_TWO_SPRINGS, A_YEAR_ON)).toBe(`${String(week)} of ${String(weeks)}`);
    expect(bookChrome(ACROSS_TWO_SPRINGS, A_YEAR_ON).week).toBe(week);
  });

  it('gives one answer on the morning the plan itself opened', () => {
    const opened = '2026-08-18';
    const { week, weeks } = seasonPosition(ACROSS_TWO_SPRINGS, opened);
    expect(sheetWeek(ACROSS_TWO_SPRINGS, opened)).toBe(`${String(week)} of ${String(weeks)}`);
    expect(bookChrome(ACROSS_TWO_SPRINGS, opened).week).toBe(week);
  });

  it('never counts past the season it is counting inside', () => {
    // The figure the book stated was unbounded, because whole weeks since the
    // plan's own first day go on climbing for as long as the plan is kept.
    const { week, weeks } = seasonPosition(ACROSS_TWO_SPRINGS, A_YEAR_ON);
    expect(week).toBeLessThanOrEqual(weeks);
    expect(weeks).toBe(Math.ceil(CLIMATE.growing_season_days / 7));
  });

  it('says a plain sentence where the book used to say a year and a half', () => {
    // 12 August is 113 days past the 21 April median frost, so it falls in the
    // seventeenth week of a season the cell holds at twenty-six.
    expect(bookChrome(ACROSS_TWO_SPRINGS, A_YEAR_ON).week).toBe(17);
    expect(seasonProgressLine(bookChrome(ACROSS_TWO_SPRINGS, A_YEAR_ON).week)).toBe(
      '17 weeks in. Everything, everywhere.',
    );
  });

  it('agrees on every morning of a season, not only on the ones picked here', () => {
    let date = '2027-04-01';
    for (let step = 0; step < 200; step += 1) {
      const { week, weeks } = seasonPosition(ACROSS_TWO_SPRINGS, date);
      expect(bookChrome(ACROSS_TWO_SPRINGS, date).week).toBe(week);
      expect(sheetWeek(ACROSS_TWO_SPRINGS, date)).toBe(`${String(week)} of ${String(weeks)}`);
      date = nextDay(date);
    }
  });
});
