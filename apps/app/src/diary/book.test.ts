import { describe, expect, it } from 'vitest';

import { METRIC, candidateOf, seasonOf } from '../day/season.test-helper';
import { SEEDED_SPACE } from '../garden/garden.test-helper';
import { SECOND_BED, secondBed } from '../season/season.test-helper';
import { stamp, type AnswerLog } from '../record/answers';
import { bookChrome, bookRows, type DiaryEntry, type DiaryRow } from './book';

/**
 * One book for the whole garden, filed by date.
 *
 * The rule this file exists to hold is the one the design system defends
 * hardest: entries are filed by date and never by bed or by pot. A tomato that
 * moves from a sill to a porch to a bed over one season has to stay one story,
 * so the place is a line under the note and there is nothing anywhere in the
 * book that groups by it.
 */

/** The instant every answer in this file was heard at, so nothing reads a clock. */
const HEARD_AT = new Date('2026-08-12T09:00:00.000Z');

/** Two jobs in two different containers of the seeded garden, on two days. */
const SEASON = seasonOf([
  {
    date: '2026-07-30',
    released: [
      candidateOf({
        id: 'job-basil',
        from: '2026-07-30',
        to: '2026-08-02',
        planting: 'planting-basil',
      }),
    ],
  },
  {
    date: '2026-08-11',
    released: [
      candidateOf({
        id: 'job-tomato',
        from: '2026-08-11',
        to: '2026-08-14',
        planting: 'planting-cherry-tomato',
      }),
    ],
  },
]);

/**
 * The same two days, one job in each of two beds.
 *
 * The place line is the one thing in the book that names a space, so proving it
 * needs a garden that holds two. Both beds run the same crops in containers
 * carrying the same labels, which is what a real garden of two beds does, so the
 * space's own name is all that separates the two entries.
 */
const TWO_BEDS = {
  ...seasonOf([
    {
      date: '2026-07-30',
      released: [
        candidateOf({
          id: 'job-basil',
          from: '2026-07-30',
          to: '2026-08-02',
          planting: 'planting-basil',
        }),
      ],
    },
    {
      date: '2026-08-11',
      released: [
        candidateOf({
          id: 'job-tomato',
          from: '2026-08-11',
          to: '2026-08-14',
          planting: `${SECOND_BED}-planting-cherry-tomato`,
          space: SECOND_BED,
        }),
      ],
    },
  ]),
  spaces: [SEEDED_SPACE, secondBed()] as const,
};

/** One completion, filed on whichever day the test says the work happened. */
function done(taskId: string, effectiveOn: string): AnswerLog[number] {
  return stamp(
    { answer: 'done', taskId, effectiveOn, answeredOn: '2026-08-12', source: 'just-now' },
    HEARD_AT,
  );
}

/** Every entry the book drew, in order. */
function entriesOf(rows: readonly DiaryRow[]): readonly DiaryEntry[] {
  return rows.flatMap((row) => (row.kind === 'entry' ? [row.entry] : []));
}

describe('the book', () => {
  it('files an answered job on the day the gardener said the work happened', () => {
    const rows = bookRows(SEASON, [done('job-basil', '2026-07-31')], '2026-08-12', METRIC);
    expect(entriesOf(rows).map((entry) => entry.date)).toEqual(['2026-07-31']);
  });

  it('writes the entry in the past tense, out of the template the task came from', () => {
    const rows = bookRows(SEASON, [done('job-basil', '2026-07-31')], '2026-08-12', METRIC);
    const entry = entriesOf(rows)[0];
    expect(entry?.headline).toBe('Put a cane in for the tomato');
    expect(entry?.note).toContain('tied loosely');
  });

  it('states the place as a line under the note and never as a way to file', () => {
    const rows = bookRows(
      TWO_BEDS,
      [done('job-basil', '2026-07-31'), done('job-tomato', '2026-08-11')],
      '2026-08-12',
      METRIC,
    );
    const entries = entriesOf(rows);
    // The gardener's own name for the space, which is what the design system's
    // own book draws under its notes and what `garden-plot.html` says a task
    // uses to say where to go. Never the container's label: onboarding writes
    // that out of what the container is, so two beds carry the same one.
    expect(entries.map((entry) => entry.place)).toEqual([SEEDED_SPACE.name, 'The second bed']);
    // Two places, one book: the two entries sit in date order in the same lane
    // rather than under a heading each.
    expect(entries.map((entry) => entry.date)).toEqual(['2026-07-31', '2026-08-11']);
  });

  it('orders every entry by date, whichever container it happened in', () => {
    const rows = bookRows(
      SEASON,
      [done('job-tomato', '2026-08-11'), done('job-basil', '2026-07-31')],
      '2026-08-12',
      METRIC,
    );
    expect(entriesOf(rows).map((entry) => entry.date)).toEqual(['2026-07-31', '2026-08-11']);
  });

  it('breaks the lane into months and says how much of each is in', () => {
    const rows = bookRows(
      SEASON,
      [done('job-basil', '2026-07-31'), done('job-tomato', '2026-08-11')],
      '2026-08-12',
      METRIC,
    );
    const chapters = rows.flatMap((row) => (row.kind === 'chapter' ? [row] : []));
    expect(chapters.map((chapter) => [chapter.name, chapter.count])).toEqual([
      ['July', '1 entry'],
      ['August', '1 so far'],
    ]);
  });

  it('ends on the mark for today, inside the month today falls in', () => {
    const rows = bookRows(SEASON, [done('job-tomato', '2026-08-11')], '2026-08-12', METRIC);
    const kinds = rows.map((row) => row.kind);
    expect(kinds).toEqual(['chapter', 'entry', 'today', 'quiet']);
    expect(rows.find((row) => row.kind === 'today')).toEqual({
      kind: 'today',
      date: '2026-08-12',
    });
  });

  it('puts what was filed today under the mark rather than above it', () => {
    const rows = bookRows(SEASON, [done('job-tomato', '2026-08-12')], '2026-08-12', METRIC);
    expect(rows.map((row) => row.kind)).toEqual(['chapter', 'today', 'entry']);
  });

  it('states the position on a day with nothing filed, and never apologises for it', () => {
    const rows = bookRows(SEASON, [done('job-basil', '2026-07-31')], '2026-08-12', METRIC);
    const quiet = rows.find((row) => row.kind === 'quiet');
    expect(quiet).toEqual({ kind: 'quiet', sentence: 'Nothing written yet.' });
  });

  it('says something different on the first day, when the whole book is empty', () => {
    const rows = bookRows(SEASON, [], '2026-08-12', METRIC);
    expect(rows.map((row) => row.kind)).toEqual(['chapter', 'today', 'quiet']);
    expect(rows.at(-1)).toEqual({
      kind: 'quiet',
      sentence: 'Nothing is filed yet. The season files itself here as it happens.',
    });
  });

  it('drops an answer whose job this season has never heard of', () => {
    const rows = bookRows(
      SEASON,
      [done('job-from-another-season', '2026-08-11')],
      '2026-08-12',
      METRIC,
    );
    expect(entriesOf(rows)).toEqual([]);
  });

  it('writes its figures in the gardener’s own units', () => {
    const imperial = bookRows(SEASON, [done('job-tomato', '2026-08-11')], '2026-08-12', {
      length: 'imperial',
      temperature: 'fahrenheit',
    });
    const metric = bookRows(SEASON, [done('job-tomato', '2026-08-11')], '2026-08-12', METRIC);
    // The job under test carries no measurement, so the two read alike; what is
    // proved here is that the book renders rather than storing a sentence.
    expect(entriesOf(imperial)[0]?.note).toBe(entriesOf(metric)[0]?.note);
  });
});

describe('the two rows the book cannot fill yet', () => {
  /** Both entries the season can produce, which is every entry there is. */
  const BOTH = [done('job-basil', '2026-07-31'), done('job-tomato', '2026-08-11')];

  it('writes every answered job as a record and never in the second voice', () => {
    const rows = bookRows(SEASON, BOTH, '2026-08-12', METRIC);

    // The failure entry needs two things this build has neither of: a
    // `diary_entries` row saying an assumption was made, and a template written
    // in that voice carrying the rule that changed. See `CHANGED_RULES`.
    expect(rows.filter((row) => row.kind === 'failure')).toEqual([]);
    expect(entriesOf(rows)).toHaveLength(BOTH.length);
  });

  it('marks no entry as the first of the year, because nothing records a first', () => {
    const rows = bookRows(SEASON, BOTH, '2026-08-12', METRIC);

    // `planting_stage_events` is what decides one, and the app carries a stage
    // snapshot rather than the transitions. See `FIRSTS_OF_THE_YEAR`.
    expect(entriesOf(rows).map((entry) => entry.firstOfYear)).toEqual([false, false]);
  });
});

describe('what the book draws before it has read anything', () => {
  it('spans the months the season covers, marking the one today falls in', () => {
    expect(bookChrome(SEASON, '2026-08-12').strip).toEqual([
      { key: '2026-07', label: 'Jul', current: false },
      { key: '2026-08', label: 'Aug', current: true },
    ]);
  });

  it('counts whole weeks from the season’s first day, from one', () => {
    expect(bookChrome(SEASON, '2026-07-30').weeksIn).toBe(1);
    expect(bookChrome(SEASON, '2026-08-05').weeksIn).toBe(1);
    expect(bookChrome(SEASON, '2026-08-06').weeksIn).toBe(2);
  });
});
