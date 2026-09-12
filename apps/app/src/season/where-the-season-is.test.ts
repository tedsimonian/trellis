import { describe, expect, it } from 'vitest';

import { addDays } from '../day/calendar';
import { loadSeason, seasonPosition, type Season } from '../day/season';
import { candidateOf, METRIC, seasonOf } from '../day/season.test-helper';
import { bookChrome } from '../diary/book';
import { seasonProgressLine } from '../diary/copy';
import type { AnswerLog } from '../record/answers';
import { growingLeft } from './copy';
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
 * Neither surface counts a week off any more. The captain's playtest of
 * 5 September 2026 met `week 24 of 31` and answered that a year does not have
 * 31 weeks: the figure was right and the length it was stated against was never
 * named, so it said nothing about the garden. Both surfaces state how much
 * growing is left instead, which is the same pair of frost dates asked the way a
 * gardener plans, and `seasonPosition` is still the one place it is derived.
 *
 * What is asserted here is the agreement itself, over the real fold both surfaces
 * run, rather than either figure on its own. `sheet.test.ts` and `book.test.ts`
 * each hold their own surface's wording.
 */

/** The seeded climate cell, which is the one both surfaces count against. */
const CLIMATE = loadSeason().climate;

/** A gardener who has answered nothing, so nothing is folded away. */
const NOTHING_ANSWERED: AnswerLog = [];

/** Where the meta line's two facts are joined, which is how the first one is read back. */
const META_SEPARATOR = ' · ';

/** Which of the meta line's two facts states how much growing is left. */
const GROWING_LEFT_FIELD = 0;

/**
 * A figure counted out of a total, which is the shape the playtest refused.
 *
 * It reads `of` rather than a word either surface writes, so a rewording that
 * kept the arithmetic would still be caught.
 */
const COUNTED_OUT_OF_A_TOTAL = /\b\d+\s+of\s+\d+\b/u;

/** How many consecutive mornings a sweep of a season walks. */
const MORNINGS_SWEPT = 200;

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

/** What the sheet says about the growing left, pulled off the line it states it on. */
function sheetGrowingLeft(season: Season, date: string): string {
  const { meta } = seasonSheet({
    season,
    date,
    at: new Date(`${date}T07:42:00.000Z`),
    log: NOTHING_ANSWERED,
    units: METRIC,
  });
  const fields = meta.split(META_SEPARATOR);
  const stated = fields[GROWING_LEFT_FIELD];
  if (stated === undefined) throw new Error(`The sheet stated no growing left: ${meta}`);
  return stated;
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
    const { daysLeft } = seasonPosition(ACROSS_TWO_SPRINGS, A_YEAR_ON);
    expect(sheetGrowingLeft(ACROSS_TWO_SPRINGS, A_YEAR_ON)).toBe(growingLeft(daysLeft));
    expect(bookChrome(ACROSS_TWO_SPRINGS, A_YEAR_ON).daysLeft).toBe(daysLeft);
  });

  it('gives one answer on the morning the plan itself opened', () => {
    const opened = '2026-08-18';
    const { daysLeft } = seasonPosition(ACROSS_TWO_SPRINGS, opened);
    expect(sheetGrowingLeft(ACROSS_TWO_SPRINGS, opened)).toBe(growingLeft(daysLeft));
    expect(bookChrome(ACROSS_TWO_SPRINGS, opened).daysLeft).toBe(daysLeft);
  });

  it('never offers more growing than the season it is counting inside holds', () => {
    // The figure the book stated was unbounded, because whole weeks since the
    // plan's own first day go on climbing for as long as the plan is kept. The
    // ceiling is the other end of the same rule: in February the frost is
    // further off than there is growing to do, and the honest answer is the
    // whole season rather than the extra weeks nothing can be sown in.
    const whole = CLIMATE.growing_season_days;
    expect(seasonPosition(ACROSS_TWO_SPRINGS, '2027-02-01').daysLeft).toBe(whole);
    expect(seasonPosition(ACROSS_TWO_SPRINGS, A_YEAR_ON).daysLeft).toBeLessThanOrEqual(whole);
  });

  it('says nothing is left once the first autumn frost is behind the day', () => {
    // Day 287 of the year is 14 October, which is the median first autumn frost
    // the seeded cell states, so a garden opened in November has no growing
    // ahead of it rather than a negative count of days.
    expect(seasonPosition(ACROSS_TWO_SPRINGS, '2027-11-20').daysLeft).toBe(0);
    expect(seasonProgressLine(0)).toBe('The growing season is over.');
  });

  it('counts the last week of the season in days rather than ending it early', () => {
    // 8 October is day 281, so six growing days are left. The figure was rounded
    // up until 6 September 2026, and flooring it on its own would have told this
    // gardener the season was over with most of a week of it still to run.
    const { daysLeft } = seasonPosition(ACROSS_TWO_SPRINGS, '2027-10-08');
    expect(daysLeft).toBe(6);
    expect(seasonProgressLine(daysLeft)).toBe('Six more growing days.');
    expect(sheetGrowingLeft(ACROSS_TWO_SPRINGS, '2027-10-08')).toBe('six more growing days');
  });

  it('says a plain sentence where the book used to say a year and a half', () => {
    // 12 August is day 224 and the cell's median first autumn frost is day 287,
    // so there are 63 days of growing ahead, which is nine whole weeks.
    expect(bookChrome(ACROSS_TWO_SPRINGS, A_YEAR_ON).daysLeft).toBe(63);
    expect(seasonProgressLine(bookChrome(ACROSS_TWO_SPRINGS, A_YEAR_ON).daysLeft)).toBe(
      'Nine more growing weeks.',
    );
  });

  it('never states a week of a length neither surface names', () => {
    // What the captain's playtest of 5 September 2026 met was `week 24 of 31`,
    // which is arithmetically right and says nothing about a garden, because
    // the length it counts against is stated nowhere. Nothing guarded the shape
    // itself, so this sweeps every morning of a season rather than the wording
    // of one: a figure counted out of a total is the thing that may not come
    // back, in either surface's own words.
    let date = '2027-04-01';
    for (let step = 0; step < MORNINGS_SWEPT; step += 1) {
      expect(sheetGrowingLeft(ACROSS_TWO_SPRINGS, date)).not.toMatch(COUNTED_OUT_OF_A_TOTAL);
      expect(seasonProgressLine(seasonPosition(ACROSS_TWO_SPRINGS, date).daysLeft)).not.toMatch(
        COUNTED_OUT_OF_A_TOTAL,
      );
      date = nextDay(date);
    }
  });

  it('agrees on every morning of a season, not only on the ones picked here', () => {
    let date = '2027-04-01';
    for (let step = 0; step < MORNINGS_SWEPT; step += 1) {
      const { daysLeft } = seasonPosition(ACROSS_TWO_SPRINGS, date);
      expect(bookChrome(ACROSS_TWO_SPRINGS, date).daysLeft).toBe(daysLeft);
      expect(sheetGrowingLeft(ACROSS_TWO_SPRINGS, date)).toBe(growingLeft(daysLeft));
      date = nextDay(date);
    }
  });
});
