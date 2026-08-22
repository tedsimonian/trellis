import { tokens } from '@trellis/design-tokens';
import type { HeldNote } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { AnswerLog } from '../record/answers';
import { REST_REASON_NOTHING_CLOSING, THIS_MONTH, countedLine } from './copy';
import { buildDay, jobsOn } from './day';
import type { Season } from './season';
import {
  METRIC,
  candidateOf,
  seasonOf,
  type CandidateSpec,
  type DaySpec,
} from './season.test-helper';

/** A gardener who has answered nothing yet, which is where most of these start. */
const NOTHING_ANSWERED: AnswerLog = [];

/**
 * The gardener pressing Done on one job, on one day.
 *
 * The whole record, because the day reads the day it was answered on as well as
 * what was said. `effectiveOn` is the same day here: filing a completion late
 * moves the day the diary reads and never the day the app heard, so it is the
 * second of the two that this file is about.
 *
 * @param taskId - The job that was answered.
 * @param answeredOn - The day the gardener pressed it, in `YYYY-MM-DD` form.
 * @returns A log of that one answer.
 */
function doneOn(taskId: string, answeredOn: string): AnswerLog {
  return [
    {
      answer: 'done',
      taskId,
      effectiveOn: answeredOn,
      answeredOn,
      occurredAt: `${answeredOn}T12:00:00.000Z`,
      source: 'just-now',
    },
  ];
}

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
    const day = buildDay(
      oneDay('2026-08-09', SIX_JOBS),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(tokens.renderRule.dayMaxCards).toBe(4);
    expect(day?.tasks).toHaveLength(tokens.renderRule.dayMaxCards);
  });

  it('counts everything it kept back rather than hinting at it', () => {
    const day = buildDay(
      oneDay('2026-08-09', SIX_JOBS),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(day?.heldBack).toBe(SIX_JOBS.length - tokens.renderRule.dayMaxCards);
  });

  it('holds nothing back on a day that fits', () => {
    const day = buildDay(
      oneDay('2026-08-09', MIXED),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(day?.tasks).toHaveLength(MIXED.length);
    expect(day?.heldBack).toBe(0);
  });
});

describe('the order a day is worked in', () => {
  it('puts weather first, then late work, then a closing window, then an open one', () => {
    const day = buildDay(
      oneDay('2026-08-09', MIXED),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(day?.tasks.map((task) => task.id)).toStrictEqual([
      'job-weather',
      'job-late',
      'job-closing',
      'job-open',
    ]);
  });

  it('is the same order whichever order the jobs arrived in', () => {
    const forward = buildDay(
      oneDay('2026-08-09', MIXED),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );
    const reversed = buildDay(
      oneDay('2026-08-09', [...MIXED].reverse()),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(reversed?.tasks.map((task) => task.id)).toStrictEqual(
      forward?.tasks.map((task) => task.id),
    );
  });

  it('is the same order at every hour of the day it was sorted for', () => {
    const season = oneDay('2026-08-09', MIXED);

    const morning = buildDay(season, '2026-08-09', at('2026-08-09', 7), METRIC, NOTHING_ANSWERED);
    const evening = buildDay(season, '2026-08-09', at('2026-08-09', 20), METRIC, NOTHING_ANSWERED);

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

    const day = buildDay(
      oneDay('2026-08-09', specs),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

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

    const day = buildDay(
      oneDay('2026-08-09', specs),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(day?.tasks.map((task) => task.id)).toStrictEqual(['job-a', 'job-b']);
  });
});

describe('which jobs a day holds', () => {
  it('carries an unanswered job forward from an earlier day while its window is open', () => {
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' })],
      },
      { date: '2026-08-12', released: [] },
    ]);

    const day = buildDay(season, '2026-08-12', at('2026-08-12'), METRIC, NOTHING_ANSWERED);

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

    const day = buildDay(season, '2026-08-12', at('2026-08-12'), METRIC, NOTHING_ANSWERED);

    expect(day?.tasks).toStrictEqual([]);
  });

  it('shows one card for a job the season released on two days', () => {
    const twice = candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' });
    const season = seasonOf([
      { date: '2026-08-09', released: [twice] },
      { date: '2026-08-10', released: [twice] },
    ]);

    const day = buildDay(season, '2026-08-10', at('2026-08-10'), METRIC, NOTHING_ANSWERED);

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

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED);

    expect(day?.tasks).toStrictEqual([]);
    expect(day?.heldBack).toBe(1);
  });

  it('knows nothing about a day the season never had', () => {
    expect(
      buildDay(
        oneDay('2026-08-09', MIXED),
        '2026-09-01',
        at('2026-09-01'),
        METRIC,
        NOTHING_ANSWERED,
      ),
    ).toBeNull();
  });

  it('drops a job the gardener answered on an earlier day, window open or not', () => {
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' })],
      },
      { date: '2026-08-12', released: [] },
    ]);

    const day = buildDay(
      season,
      '2026-08-12',
      at('2026-08-12'),
      METRIC,
      doneOn('job-stake', '2026-08-09'),
    );

    expect(day?.tasks).toStrictEqual([]);
  });

  it('keeps it on the day it was answered on, which is the day that counts it', () => {
    // The carry-forward is what the test above takes away and this one is what
    // it must not: the day the gardener pressed Done is the day whose progress
    // row, position and done count are built from that job.
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' })],
      },
    ]);

    const day = buildDay(
      season,
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      doneOn('job-stake', '2026-08-09'),
    );

    expect(day?.tasks.map((task) => task.id)).toStrictEqual(['job-stake']);
  });

  it('carries a deferred job forward, because a deferral settles nothing', () => {
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' })],
      },
      { date: '2026-08-12', released: [] },
    ]);
    const deferred: AnswerLog = [
      {
        answer: 'not-today',
        taskId: 'job-stake',
        answeredOn: '2026-08-09',
        occurredAt: '2026-08-09T12:00:00.000Z',
      },
    ];

    const day = buildDay(season, '2026-08-12', at('2026-08-12'), METRIC, deferred);

    expect(day?.tasks.map((task) => task.id)).toStrictEqual(['job-stake']);
  });

  it('drops a job the gardener declined, because a decline settles it too', () => {
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' })],
      },
      { date: '2026-08-12', released: [] },
    ]);
    const declined: AnswerLog = [
      {
        answer: 'declined',
        taskId: 'job-stake',
        answeredOn: '2026-08-09',
        occurredAt: '2026-08-09T12:00:00.000Z',
      },
    ];

    const day = buildDay(season, '2026-08-12', at('2026-08-12'), METRIC, declined);

    expect(day?.tasks).toStrictEqual([]);
  });

  it('never names an answered job as the next dated thing', () => {
    // The over-count one day further out: the day the gardener is standing on
    // would end on "Next: Thursday - stake the tomatoes" for a job they staked
    // on Sunday.
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' })],
      },
      { date: '2026-08-10', released: [] },
      { date: '2026-08-12', released: [] },
    ]);

    const day = buildDay(
      season,
      '2026-08-10',
      at('2026-08-10'),
      METRIC,
      doneOn('job-stake', '2026-08-09'),
    );

    expect(day?.next).toBeNull();
  });
});

describe('every job still asking on a day', () => {
  /**
   * The gardener putting a job off, on one day.
   *
   * @param taskId - The job that was answered.
   * @param answeredOn - The day the gardener pressed it, in `YYYY-MM-DD` form.
   * @returns A log of that one answer.
   */
  function deferredOn(taskId: string, answeredOn: string): AnswerLog {
    return [{ answer: 'not-today', taskId, answeredOn, occurredAt: `${answeredOn}T12:00:00.000Z` }];
  }

  /**
   * What the Garden tab reads, as identifiers.
   *
   * @param season - The season the day is read out of.
   * @param date - The day being read, in `YYYY-MM-DD` form.
   * @param log - Everything the gardener has answered.
   * @param today - The day they are standing in. The day being read unless a
   *        test is about a season that no longer reaches today.
   * @returns The identifiers, in the order the day would hand them over.
   */
  function openJobs(season: Season, date: string, log: AnswerLog, today = date): string[] {
    return jobsOn({ season, date, today, at: at(date), units: METRIC, log }).map((task) => task.id);
  }

  /** One job, open for a week from the ninth. */
  function oneWeekJob(): Season {
    return seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' })],
      },
      { date: '2026-08-12', released: [] },
    ]);
  }

  it('keeps a job nobody has answered', () => {
    expect(openJobs(oneWeekJob(), '2026-08-12', NOTHING_ANSWERED)).toStrictEqual(['job-stake']);
  });

  it('drops a job the gardener answered on an earlier day', () => {
    expect(openJobs(oneWeekJob(), '2026-08-12', doneOn('job-stake', '2026-08-09'))).toStrictEqual(
      [],
    );
  });

  it('drops a job the gardener answered this morning', () => {
    // The defect this reading exists for: the day itself keeps the card so it
    // cannot vanish under the gardener's own finger, and the Garden tab used to
    // read that and light the bed up beside a job the day had finished with.
    expect(openJobs(oneWeekJob(), '2026-08-09', doneOn('job-stake', '2026-08-09'))).toStrictEqual(
      [],
    );
  });

  it('leaves the day itself holding that same job, so its own count is unchanged', () => {
    const day = buildDay(
      oneWeekJob(),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      doneOn('job-stake', '2026-08-09'),
    );

    expect(day?.tasks.map((task) => task.id)).toStrictEqual(['job-stake']);
  });

  it('drops a job put off this morning, and asks again tomorrow', () => {
    const season = oneWeekJob();
    const deferred = deferredOn('job-stake', '2026-08-09');

    expect(openJobs(season, '2026-08-09', deferred)).toStrictEqual([]);
    expect(openJobs(season, '2026-08-12', deferred)).toStrictEqual(['job-stake']);
  });

  it('scopes a deferral to the day it was given, not to the day a stale season shows', () => {
    // A season that no longer reaches today shows its last known day, and a
    // deferral given this morning is still a thing said this morning. It is the
    // reading `dayScreen` takes, so it is the reading this takes.
    const season = oneWeekJob();

    expect(
      openJobs(season, '2026-08-12', deferredOn('job-stake', '2026-08-14'), '2026-08-14'),
    ).toStrictEqual([]);
  });

  it("answering today's watering leaves tomorrow's occurrence of it alone", () => {
    // One job re-issued every morning. Answering the card in front of the
    // gardener closes that occurrence and says nothing about the next one, which
    // is the same thing the season sheet is right about.
    const season = seasonOf([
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
    const watered = doneOn('job-water-1', '2026-08-10');

    expect(openJobs(season, '2026-08-10', watered)).toStrictEqual([]);
    expect(openJobs(season, '2026-08-11', watered)).toStrictEqual(['job-water-2']);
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
const LATER_MONTHS: readonly DaySpec[] = [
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
    const day = buildDay(
      seasonOf(LATER_MONTHS),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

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

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED);

    expect(day?.heldBackHorizon).toBe(THIS_MONTH);
    expect(countedLine(day?.heldBack ?? 0, day?.heldBackHorizon ?? '')).toBe(
      'One more thing this month',
    );
  });

  it('counts nothing that falls outside the horizon it names', () => {
    const shown = '2026-08-09';

    for (const days of [LATER_MONTHS, LATER_MONTHS.slice(0, 2)]) {
      const season = seasonOf(days);
      const day = buildDay(season, shown, at(shown), METRIC, NOTHING_ANSWERED);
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

    const day = buildDay(season, '2026-11-30', at('2026-11-30'), METRIC, NOTHING_ANSWERED);

    expect(countedLine(day?.heldBack ?? 0, day?.heldBackHorizon ?? '')).toBe(
      'One more thing before January',
    );
    expect(horizonEnd(day?.heldBackHorizon ?? '', '2026-11-30')).toBe('2027-01-01');
  });

  it('states the same horizon for work the four-card cap held back', () => {
    const day = buildDay(
      oneDay('2026-08-09', SIX_JOBS),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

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

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED);

    expect(day?.next?.date).toBe('2026-08-11');
    expect(day?.next?.headline).toBe('Put a cane in for the tomato');
  });

  it('says nothing when the season ends here', () => {
    const day = buildDay(
      oneDay('2026-08-09', MIXED),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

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

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED);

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

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED);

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
      buildDay(closesOnTheEdge, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED)
        ?.restReason,
    ).toBeNull();
    expect(
      buildDay(closesTheDayAfter, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED)
        ?.restReason,
    ).toBe(REST_REASON_NOTHING_CLOSING);
  });

  it('ignores a window that has already closed, which says nothing about today', () => {
    const season = seasonOf([
      {
        date: '2026-08-01',
        released: [candidateOf({ id: 'job-gone', from: '2026-08-01', to: '2026-08-05' })],
      },
      { date: '2026-08-09', released: [] },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED);

    expect(day?.tasks).toHaveLength(0);
    expect(day?.restReason).toBe(REST_REASON_NOTHING_CLOSING);
  });
});

/** Rain the engine counted over some days ahead, held against one plant. */
function rainHold(plantingId: string, forecastDays: number): HeldNote {
  return {
    planting_id: plantingId,
    reason: { kind: 'rain_covers_watering', forecast_days: forecastDays },
  };
}

/** A watering can that covered one plant, which is what vetoes the rain half. */
function wateredHold(plantingId: string): HeldNote {
  return {
    planting_id: plantingId,
    reason: { kind: 'watered_recently', days_ago: 1, cadence_days: 3 },
  };
}

/** A quiet day with nothing closing inside the week, so only the rain half moves. */
function quietDayHolding(held: readonly HeldNote[]): Season {
  return seasonOf([{ date: '2026-08-09', released: [], held }]);
}

describe('the rain half of a quiet day', () => {
  it('names the rain and the days it was counted over', () => {
    const day = buildDay(
      quietDayHolding([rainHold('planting-radish', 3)]),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(day?.restReason).toBe(
      'Rain in the next three days covers the watering, and nothing has a window closing this week.',
    );
  });

  it('names the day rather than counting it where the rain was counted over one', () => {
    // `waterFacts` slices the forecast from the day being planned, so a one-day
    // horizon is that day. Sweetcorn at harvest is the one curated stage that
    // asks for it.
    const day = buildDay(
      quietDayHolding([rainHold('planting-sweetcorn', 1)]),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(day?.restReason).toBe(
      'Rain today covers the watering, and nothing has a window closing this week.',
    );
  });

  it('names the furthest horizon the day held, which is the one true of every plant', () => {
    const day = buildDay(
      quietDayHolding([rainHold('planting-radish', 2), rainHold('planting-corn', 5)]),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(day?.restReason).toContain('Rain in the next five days');
  });

  it('says nothing about rain where a watering can covered part of the answer', () => {
    // "Rain covers the watering" is a claim about the watering, all of it, so a
    // day where any plant was skipped for a different reason withholds the half
    // rather than narrowing it.
    const day = buildDay(
      quietDayHolding([rainHold('planting-radish', 3), wateredHold('planting-lettuce')]),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
      NOTHING_ANSWERED,
    );

    expect(day?.restReason).toBe(REST_REASON_NOTHING_CLOSING);
  });

  it('says the rain half on its own where a window does close inside the week', () => {
    const season = seasonOf([
      { date: '2026-08-09', released: [], held: [rainHold('planting-radish', 3)] },
      {
        date: '2026-08-11',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-11', to: '2026-08-14' })],
      },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED);

    expect(day?.restReason).toBe('Rain in the next three days covers the watering.');
  });

  it('says nothing at all where the day holds neither half', () => {
    const season = seasonOf([
      { date: '2026-08-09', released: [], held: [wateredHold('planting-lettuce')] },
      {
        date: '2026-08-11',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-11', to: '2026-08-14' })],
      },
    ]);

    expect(
      buildDay(season, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED)?.restReason,
    ).toBeNull();
  });

  it('reads the day being shown rather than any other day of the season', () => {
    const season = seasonOf([
      { date: '2026-08-09', released: [] },
      { date: '2026-08-10', released: [], held: [rainHold('planting-radish', 3)] },
    ]);

    expect(
      buildDay(season, '2026-08-09', at('2026-08-09'), METRIC, NOTHING_ANSWERED)?.restReason,
    ).toBe(REST_REASON_NOTHING_CLOSING);
  });
});
