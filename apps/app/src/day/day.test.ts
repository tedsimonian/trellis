import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { REST_REASON_NOTHING_CLOSING, THIS_MONTH, countedLine } from './copy';
import { buildDay } from './day';
import type { SeededDay } from './season';
import { METRIC, candidateOf, seasonOf, type CandidateSpec } from './season.test-helper';

/** The instant a day is being drawn at. Midday, so a job can be past its own deadline. */
function at(date: string, hour = 12): Date {
  return new Date(`${date}T${String(hour).padStart(2, '0')}:00:00.000Z`);
}

/** A season of one day, holding the jobs the test hands it. */
function oneDay(date: string, specs: readonly CandidateSpec[]) {
  return seasonOf([{ date, released: specs.map(candidateOf) }]);
}

/** The four kinds of pressure the design system orders a day by, out of order. */
const MIXED: readonly CandidateSpec[] = [
  { id: 'job-open', from: '2026-08-09', to: '2026-08-25' },
  { id: 'job-late', from: '2026-08-08', to: '2026-08-09T06:00:00.000Z' },
  { id: 'job-closing', from: '2026-08-09', to: '2026-08-14' },
  { id: 'job-weather', from: '2026-08-09', to: '2026-08-10', weather: true },
];

/** Six jobs of one kind, which is two more than a day will ever draw. */
const SIX_JOBS: readonly CandidateSpec[] = ['a', 'b', 'c', 'd', 'e', 'f'].map((letter) => ({
  id: `job-${letter}`,
  from: '2026-08-09',
  to: '2026-08-20',
}));

describe('the four-card cap', () => {
  it('never hands over more cards than the design system draws in a day', () => {
    const day = buildDay(oneDay('2026-08-09', SIX_JOBS), '2026-08-09', at('2026-08-09'), METRIC);

    expect(tokens.renderRule.dayMaxCards).toBe(4);
    expect(day?.tasks).toHaveLength(tokens.renderRule.dayMaxCards);
  });

  it('counts everything it kept back rather than hinting at it', () => {
    const day = buildDay(oneDay('2026-08-09', SIX_JOBS), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.heldBack).toBe(SIX_JOBS.length - tokens.renderRule.dayMaxCards);
  });

  it('holds nothing back on a day that fits', () => {
    const day = buildDay(oneDay('2026-08-09', MIXED), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks).toHaveLength(MIXED.length);
    expect(day?.heldBack).toBe(0);
  });
});

describe('the order a day is worked in', () => {
  it('puts weather first, then late work, then a closing window, then an open one', () => {
    const day = buildDay(oneDay('2026-08-09', MIXED), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks.map((task) => task.id)).toStrictEqual([
      'job-weather',
      'job-late',
      'job-closing',
      'job-open',
    ]);
  });

  it('is the same order whichever order the jobs arrived in', () => {
    const forward = buildDay(oneDay('2026-08-09', MIXED), '2026-08-09', at('2026-08-09'), METRIC);
    const reversed = buildDay(
      oneDay('2026-08-09', [...MIXED].reverse()),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
    );

    expect(reversed?.tasks.map((task) => task.id)).toStrictEqual(
      forward?.tasks.map((task) => task.id),
    );
  });

  it('is the same order at every hour of the day it was sorted for', () => {
    const season = oneDay('2026-08-09', MIXED);

    const morning = buildDay(season, '2026-08-09', at('2026-08-09', 7), METRIC);
    const evening = buildDay(season, '2026-08-09', at('2026-08-09', 20), METRIC);

    expect(evening?.tasks.map((task) => task.id)).toStrictEqual(
      morning?.tasks.map((task) => task.id),
    );
  });

  it('separates two jobs of the same kind by the harder deadline, then by urgency', () => {
    const specs: readonly CandidateSpec[] = [
      { id: 'job-later', from: '2026-08-09', to: '2026-08-13', urgency: 4 },
      { id: 'job-sooner-quiet', from: '2026-08-09', to: '2026-08-12', urgency: 1 },
      { id: 'job-sooner-loud', from: '2026-08-09', to: '2026-08-12', urgency: 4 },
    ];

    const day = buildDay(oneDay('2026-08-09', specs), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks.map((task) => task.id)).toStrictEqual([
      'job-sooner-loud',
      'job-sooner-quiet',
      'job-later',
    ]);
  });

  it('breaks the last tie on the identifier, so no order depends on input order', () => {
    const specs: readonly CandidateSpec[] = [
      { id: 'job-b', from: '2026-08-09', to: '2026-08-12' },
      { id: 'job-a', from: '2026-08-09', to: '2026-08-12' },
    ];

    const day = buildDay(oneDay('2026-08-09', specs), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks.map((task) => task.id)).toStrictEqual(['job-a', 'job-b']);
  });
});

describe('which jobs a day holds', () => {
  it('carries a job forward from an earlier day while its window is still open', () => {
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' })],
      },
      { date: '2026-08-12', released: [] },
    ]);

    const day = buildDay(season, '2026-08-12', at('2026-08-12'), METRIC);

    expect(day?.tasks.map((task) => task.id)).toStrictEqual(['job-stake']);
  });

  it('drops it once its window has closed', () => {
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-11' })],
      },
      { date: '2026-08-12', released: [] },
    ]);

    const day = buildDay(season, '2026-08-12', at('2026-08-12'), METRIC);

    expect(day?.tasks).toStrictEqual([]);
  });

  it('shows one card for a job the season released on two days', () => {
    const twice = candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' });
    const season = seasonOf([
      { date: '2026-08-09', released: [twice] },
      { date: '2026-08-10', released: [twice] },
    ]);

    const day = buildDay(season, '2026-08-10', at('2026-08-10'), METRIC);

    expect(day?.tasks).toHaveLength(1);
  });

  it('counts a repeated job once behind the day rather than once a morning', () => {
    // The same watering job, re-issued on two mornings, is one thing the
    // gardener still has to do.
    const season = seasonOf([
      { date: '2026-08-09', released: [] },
      {
        date: '2026-08-10',
        released: [
          candidateOf({
            id: 'job-water-1',
            from: '2026-08-10',
            to: '2026-08-11',
            planting: 'planting-basil',
          }),
        ],
      },
      {
        date: '2026-08-11',
        released: [
          candidateOf({
            id: 'job-water-2',
            from: '2026-08-11',
            to: '2026-08-12',
            planting: 'planting-basil',
          }),
        ],
      },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks).toStrictEqual([]);
    expect(day?.heldBack).toBe(1);
  });

  it('knows nothing about a day the season never had', () => {
    expect(
      buildDay(oneDay('2026-08-09', MIXED), '2026-09-01', at('2026-09-01'), METRIC),
    ).toBeNull();
  });
});

/** The month names, so a test can check a sentence against the season's own dates. */
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** The first day of a month, carrying an overflowing month into the next year. */
function firstOfMonth(year: number, month: number): string {
  const rolled = month > MONTHS.length;
  const carriedYear = rolled ? year + 1 : year;
  const carriedMonth = rolled ? month - MONTHS.length : month;
  return `${String(carriedYear)}-${String(carriedMonth).padStart(2, '0')}-01`;
}

/**
 * The first day the horizon a counted line names no longer covers.
 *
 * This is the whole point of the assertion: it turns the sentence back into a
 * date, so a test can check that nothing the count reached falls outside what
 * the sentence claims.
 */
function horizonEnd(phrase: string, shownDate: string): string {
  const year = Number(shownDate.slice(0, 'YYYY'.length));
  const shownMonth = Number(shownDate.slice('YYYY-'.length, 'YYYY-MM'.length));
  if (phrase === THIS_MONTH) return firstOfMonth(year, shownMonth + 1);
  const named = MONTHS.indexOf(phrase.replace('before ', '') as (typeof MONTHS)[number]) + 1;
  return named > shownMonth ? firstOfMonth(year, named) : firstOfMonth(year + 1, named);
}

/** A season that runs on into two later months, which is where a week-long claim breaks. */
const LATER_MONTHS: readonly SeededDay[] = [
  {
    date: '2026-08-09',
    released: [candidateOf({ id: 'job-today', from: '2026-08-09', to: '2026-08-20' })],
  },
  {
    date: '2026-08-30',
    released: [candidateOf({ id: 'job-august', from: '2026-08-30', to: '2026-09-02' })],
  },
  {
    date: '2026-09-14',
    released: [candidateOf({ id: 'job-september', from: '2026-09-14', to: '2026-09-20' })],
  },
  {
    date: '2026-10-02',
    released: [candidateOf({ id: 'job-october', from: '2026-10-02', to: '2026-10-09' })],
  },
];

describe('the horizon the counted line states', () => {
  // The number was always right and the sentence was not: it counted the rest
  // of the season and said "this week". The two are asserted together here,
  // because stating either one without the other is what made it a lie.
  it('names the month everything it counted falls before', () => {
    const day = buildDay(seasonOf(LATER_MONTHS), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.heldBack).toBe(3);
    expect(countedLine(day?.heldBack ?? 0, day?.heldBackHorizon ?? '')).toBe(
      'Three more things before November',
    );
  });

  it('says this month where the season runs out inside it', () => {
    const season = seasonOf([
      { date: '2026-08-09', released: [] },
      {
        date: '2026-08-15',
        released: [candidateOf({ id: 'job-thin', from: '2026-08-15', to: '2026-08-18' })],
      },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.heldBackHorizon).toBe(THIS_MONTH);
    expect(countedLine(day?.heldBack ?? 0, day?.heldBackHorizon ?? '')).toBe(
      'One more thing this month',
    );
  });

  it('counts nothing that falls outside the horizon it names', () => {
    const shown = '2026-08-09';

    for (const days of [LATER_MONTHS, LATER_MONTHS.slice(0, 2)]) {
      const season = seasonOf(days);
      const day = buildDay(season, shown, at(shown), METRIC);
      const end = horizonEnd(day?.heldBackHorizon ?? '', shown);

      // Every job the count reached is a job on one of these days, so the days
      // are what the sentence has to be true of.
      for (const seeded of season.days) {
        expect(seeded.date < end).toBe(true);
      }
    }
  });

  it('steps into the next year for a season that runs out in December', () => {
    const season = seasonOf([
      { date: '2026-11-30', released: [] },
      {
        date: '2026-12-20',
        released: [candidateOf({ id: 'job-winter', from: '2026-12-20', to: '2026-12-27' })],
      },
    ]);

    const day = buildDay(season, '2026-11-30', at('2026-11-30'), METRIC);

    expect(countedLine(day?.heldBack ?? 0, day?.heldBackHorizon ?? '')).toBe(
      'One more thing before January',
    );
    expect(horizonEnd(day?.heldBackHorizon ?? '', '2026-11-30')).toBe('2027-01-01');
  });

  it('states the same horizon for work the four-card cap held back', () => {
    const day = buildDay(oneDay('2026-08-09', SIX_JOBS), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.heldBack).toBe(SIX_JOBS.length - tokens.renderRule.dayMaxCards);
    expect(countedLine(day?.heldBack ?? 0, day?.heldBackHorizon ?? '')).toBe(
      'Two more things this month',
    );
  });
});

describe('the next dated thing', () => {
  it('names the first later day that has any work, and what leads it', () => {
    const season = seasonOf([
      { date: '2026-08-09', released: [] },
      { date: '2026-08-10', released: [] },
      {
        date: '2026-08-11',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-11', to: '2026-08-18' })],
      },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.next?.date).toBe('2026-08-11');
    expect(day?.next?.headline).toBe('Put a cane in for the tomato');
  });

  it('says nothing when the season ends here', () => {
    const day = buildDay(oneDay('2026-08-09', MIXED), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.next).toBeNull();
  });
});

describe('why a quiet day is quiet', () => {
  it('says nothing has a window closing this week when nothing has', () => {
    const season = seasonOf([
      { date: '2026-08-09', released: [] },
      {
        date: '2026-08-20',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-20', to: '2026-08-27' })],
      },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks).toHaveLength(0);
    expect(day?.restReason).toBe(REST_REASON_NOTHING_CLOSING);
  });

  it('says nothing at all when a window does close inside the week', () => {
    const season = seasonOf([
      { date: '2026-08-09', released: [] },
      {
        date: '2026-08-11',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-11', to: '2026-08-14' })],
      },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.restReason).toBeNull();
  });

  it('reads the same week the day orders its jobs by, to the day', () => {
    // A window is named by the last day it can be done on, which is the day
    // before the instant it ends: a job whose window runs to midnight on the
    // 17th is a job to be done on the 16th. Seven days from the 9th is the
    // 16th, so that job is the last one inside the week and the one a day
    // later is the first one outside it.
    const closesOnTheEdge = seasonOf([
      { date: '2026-08-09', released: [] },
      {
        date: '2026-08-16',
        released: [candidateOf({ id: 'job-edge', from: '2026-08-16', to: '2026-08-17' })],
      },
    ]);
    const closesTheDayAfter = seasonOf([
      { date: '2026-08-09', released: [] },
      {
        date: '2026-08-17',
        released: [candidateOf({ id: 'job-past', from: '2026-08-17', to: '2026-08-18' })],
      },
    ]);

    expect(
      buildDay(closesOnTheEdge, '2026-08-09', at('2026-08-09'), METRIC)?.restReason,
    ).toBeNull();
    expect(buildDay(closesTheDayAfter, '2026-08-09', at('2026-08-09'), METRIC)?.restReason).toBe(
      REST_REASON_NOTHING_CLOSING,
    );
  });

  it('ignores a window that has already closed, which says nothing about today', () => {
    const season = seasonOf([
      {
        date: '2026-08-01',
        released: [candidateOf({ id: 'job-gone', from: '2026-08-01', to: '2026-08-05' })],
      },
      { date: '2026-08-09', released: [] },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks).toHaveLength(0);
    expect(day?.restReason).toBe(REST_REASON_NOTHING_CLOSING);
  });
});
