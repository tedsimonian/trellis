import { forecastDays, type ForecastDays } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { day } from './fixtures.test-helper.js';

/**
 * The compiler's own refusal of a position read as a calendar fact.
 *
 * Three separate review rounds found three separate readings of a row's place
 * in `forecast.days` as a fact about the calendar, and each was closed at its
 * own call site while the next one stayed writable. This file is the fourth
 * one's guard, and it is a **type-level fixture**: every `@ts-expect-error`
 * below marks a line that used to compile and now must not.
 *
 * **`pnpm typecheck` is what fails it**, and it fails in both directions. A
 * marked line that stops being an error is reported as an unused directive, so
 * putting `days` back behind an array would break the build here rather than
 * somewhere a gardener finds out. There is no separate runner and no separate
 * configuration: the repository-wide typecheck the gate already runs is the
 * prover.
 *
 * The three defects, in the order they were found:
 *
 * - `ruleGreenhouseVent` read `days[0]` as today, so a gardener could be told
 *   today to open the vents for tomorrow's high.
 * - `planningDays` started the plan at the first surviving row rather than at
 *   the day being planned, so a rebuild whose forecast opened on tomorrow took
 *   today's cards and today's diary entries with it.
 * - `runFrom` and `waterFacts` read N rows as N consecutive days, so a day
 *   missing from the middle of a week made the engine state a heat run and a
 *   rainfall total covering a day nothing forecast.
 *
 * Each of the first three `describe`s holds the shape that used to compile
 * beside the calendar question that replaced it, so the refusal and the answer
 * are read together. The fourth refuses no shape and is here for the same
 * reason: one date is answered by one row, held where the rows are kept rather
 * than per reader, so a reader added later cannot be the one that counts a
 * repeated date twice.
 */

/** The day the source gave an incomplete reading for, so no row carries it. */
const THE_MISSING_DAY = '2027-04-16';

/**
 * A week whose first row is not the day a pass would be standing on.
 *
 * The live edge drops a day the aggregate answered short about, so a forecast
 * issued on the 15th can open on the 16th. That is what turns `days[0]` from a
 * harmless shorthand into a claim about a day nobody forecast.
 */
function openingOnTomorrow(): ForecastDays {
  return forecastDays([day('2027-04-16'), day('2027-04-17'), day('2027-04-18')]);
}

/** A week with a day missing from the middle of it, which is the gap case. */
function withAGapInTheMiddle(): ForecastDays {
  return forecastDays([
    day('2027-04-15', { precipitation_mm: 4 }),
    day('2027-04-17', { precipitation_mm: 6 }),
    day('2027-04-18', { precipitation_mm: 2 }),
  ]);
}

describe('the first row is not today', () => {
  it('cannot be reached by position at all', () => {
    const days = openingOnTomorrow();

    // @ts-expect-error `days[0]` is the defect `ruleGreenhouseVent` carried: a position is not a day.
    const byPosition: unknown = days[0];

    expect(byPosition).toBeUndefined();
  });

  it('answers nothing for a day the forecast opened after', () => {
    const days = openingOnTomorrow();

    // The pass stands on the 15th and the forecast opens on the 16th, so the
    // honest answer about the 15th is that there is none. Read by position the
    // 16th would have been handed over as today's weather.
    expect(days.on('2027-04-15')).toBeUndefined();
    expect(days.on('2027-04-16')?.date).toBe('2027-04-16');
  });
});

describe('the plan is anchored on the day being planned', () => {
  it('cannot be asked where its rows begin', () => {
    const days = openingOnTomorrow();

    // @ts-expect-error `planningDays` anchored the plan here, and a plan opens on a day rather than on a row.
    const firstRow: unknown = days[0];
    // @ts-expect-error The rows cannot be counted either, so `days[days.length - 1]` cannot be written.
    const rowCount: unknown = days.length;

    expect(firstRow).toBeUndefined();
    expect(rowCount).toBeUndefined();
  });

  it('states only the far end, which is how far a plan may read weather', () => {
    expect(openingOnTomorrow().lastDateHeld()).toBe('2027-04-18');
    expect(forecastDays([]).lastDateHeld()).toBeUndefined();
  });
});

describe('a run of rows is not a run of days', () => {
  it('cannot be stepped along by position', () => {
    const days = withAGapInTheMiddle();

    // @ts-expect-error `runFrom` stepped the rows like this, and two rows side by side can be two days apart.
    const nextRow: unknown = days[1];

    expect(nextRow).toBeUndefined();
  });

  it('answers nothing for the day after a day the forecast lost', () => {
    const days = withAGapInTheMiddle();

    // The 15th and the 17th sit side by side in the recording. Asked for the
    // calendar day after the 15th, the forecast has nothing, which is what ends
    // a heat run at the gap instead of counting straight across it.
    expect(days.dayAfter('2027-04-15')).toBeUndefined();
    expect(days.on(THE_MISSING_DAY)).toBeUndefined();
    expect(days.dayAfter('2027-04-17')?.date).toBe('2027-04-18');
  });

  it('states a stretch in calendar days and never in rows', () => {
    const span = withAGapInTheMiddle().spanning('2027-04-15', '2027-04-17');

    // Three days of calendar, two rows inside them. `waterFacts` stated the row
    // count, so "10 mm of rain over the next 2 days" told a gardener the rain
    // arrives a day sooner than the forecast said.
    expect(span.daysReached).toBe(3);
    expect(span.datesHeld).toStrictEqual(['2027-04-15', '2027-04-17']);
    expect(span.rainfallMm).toBe(10);
  });

  it('reaches only as far as the furthest row inside the stretch', () => {
    // Asked out to the 18th with nothing past the 17th, the stretch says it
    // reached three days rather than four: a forecast that stops part way
    // through reached only as far as it reached.
    const stops = forecastDays([day('2027-04-15'), day('2027-04-17')]).spanning(
      '2027-04-15',
      '2027-04-18',
    );

    expect(stops.daysReached).toBe(3);
    expect(forecastDays([]).spanning('2027-04-15', '2027-04-18').daysReached).toBe(0);
  });
});

describe('one date is answered by one row', () => {
  /**
   * Two rows for the 15th, which nothing produces today and the type must still
   * refuse to state a figure from.
   *
   * A stretch that counted both would add the same day's rain twice and name the
   * date twice in the justification, while `on` reported a single row: a
   * rainfall total no source supplied, said out loud to a gardener, which is the
   * one class of figure this whole type exists to make unwritable. Holding the
   * rule where the rows are kept is what stops a reader added later from being
   * the one that counts them both.
   */
  function twiceOnTheFifteenth(): ForecastDays {
    return forecastDays([
      day('2027-04-15', { precipitation_mm: 4 }),
      day('2027-04-15', { precipitation_mm: 9 }),
      day('2027-04-16', { precipitation_mm: 2 }),
    ]);
  }

  it('answers with the first row the source supplied for that date', () => {
    expect(twiceOnTheFifteenth().on('2027-04-15')?.precipitation_mm).toBe(4);
  });

  it('sums a stretch over that one row, so no total names rain nobody forecast', () => {
    const span = twiceOnTheFifteenth().spanning('2027-04-15', '2027-04-16');

    expect(span.rainfallMm).toBe(6);
    expect(span.datesHeld).toStrictEqual(['2027-04-15', '2027-04-16']);
    expect(span.daysReached).toBe(2);
  });

  it('walks that one row, and states the far end from it', () => {
    const days = twiceOnTheFifteenth();

    expect([...days.inDateOrder()].map((row) => row.date)).toStrictEqual([
      '2027-04-15',
      '2027-04-16',
    ]);
    expect([...days.narrowedTo('2027-04-15', '2027-04-15').inDateOrder()]).toHaveLength(1);
    expect(days.lastDateHeld()).toBe('2027-04-16');
  });
});
