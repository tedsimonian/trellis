import { describe, expect, it } from 'vitest';

import { REST_REASON_NOTHING_CLOSING } from './copy';
import {
  METRIC,
  candidateOf,
  forecastOver,
  seasonOf,
  type CandidateSpec,
} from './season.test-helper';
import { loadSeason } from './season';
import type { Answers } from '../record/answers';
import { dayScreen, type DayInput } from './state';

/** The last day the committed recording behind the seeded season covers. */
const SEEDED_FORECAST_END = loadSeason().forecast.days.at(-1)?.date ?? '';

/** The day after a given one, so a test can stand just past the recording's end. */
function dateAfter(date: string): string {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, ISO_DATE_LENGTH);
}

/** How many characters of an ISO instant are the calendar date. */
const ISO_DATE_LENGTH = 10;

/**
 * The two-job season, with a forecast covering exactly the days named.
 *
 * The only thing under test here is which days the recording reaches, so the
 * rows are the seeded one relabelled and nothing reads what is in them.
 */
function forecastCovering(dates: readonly string[]) {
  const season = oneDay('2026-08-09', TWO_JOBS);
  return { ...season, forecast: forecastOver(season, dates) };
}

/** A season of one day, holding the jobs the test hands it. */
function oneDay(date: string, specs: readonly CandidateSpec[]) {
  return seasonOf([{ date, released: specs.map(candidateOf) }]);
}

/** The two jobs most of these tests work through, one of them weather-forced. */
const TWO_JOBS: readonly CandidateSpec[] = [
  { id: 'job-heat', from: '2026-08-09', to: '2026-08-10', weather: true, urgency: 5 },
  { id: 'job-stake', from: '2026-08-09', to: '2026-08-16' },
];

/** Everything the screen is derived from, with today inside the season and nothing wrong. */
function inputOf(overrides: Partial<DayInput> = {}): DayInput {
  return {
    season: oneDay('2026-08-09', TWO_JOBS),
    today: '2026-08-09',
    clock: new Date(2026, 7, 9, 9, 30, 0),
    units: METRIC,
    answers: {},
    reachability: 'reachable',
    saveFailed: false,
    refusedJob: null,
    ...overrides,
  };
}

describe('what fills the stage', () => {
  it('hands over the first job that has not been answered', () => {
    const screen = dayScreen(inputOf());

    expect(screen.stage.kind).toBe('working');
    expect(screen.stage.kind === 'working' ? screen.stage.task.id : null).toBe('job-heat');
  });

  it('marks a weather-forced job as the interrupt it is', () => {
    const screen = dayScreen(inputOf());

    expect(screen.stage.kind === 'working' ? screen.stage.interrupt : null).toBe(true);
  });

  it('moves on once a job has been answered, whichever way it was answered', () => {
    const answers: Answers = { 'job-heat': 'not-today' };

    const screen = dayScreen(inputOf({ answers }));

    expect(screen.stage.kind === 'working' ? screen.stage.task.id : null).toBe('job-stake');
  });

  it('ends the day once every job has an answer, counting only what was done', () => {
    const answers: Answers = { 'job-heat': 'done', 'job-stake': 'not-today' };

    const screen = dayScreen(inputOf({ answers }));

    expect(screen.stage).toStrictEqual({ kind: 'finished', done: 1, heldBack: 0 });
  });

  it('rests on a day with no jobs at all', () => {
    const screen = dayScreen(inputOf({ season: oneDay('2026-08-09', []) }));

    expect(screen.stage).toStrictEqual({ kind: 'rest' });
  });
});

describe('the day progress row', () => {
  it('has one segment per job: answered, on the stage, and still to come', () => {
    const screen = dayScreen(
      inputOf({
        season: oneDay('2026-08-09', [
          ...TWO_JOBS,
          { id: 'job-water', from: '2026-08-09', to: '2026-08-16' },
        ]),
        answers: { 'job-heat': 'done' },
      }),
    );

    expect(screen.progress).toStrictEqual([
      { kind: 'answered' },
      { kind: 'current', status: 'growth' },
      { kind: 'waiting' },
    ]);
  });

  it('carries the status hue of the job on the stage, so an interrupt shows in the row', () => {
    expect(dayScreen(inputOf()).progress[0]).toStrictEqual({ kind: 'current', status: 'cold' });
  });

  it('draws every segment answered once the day is done', () => {
    const answers: Answers = { 'job-heat': 'done', 'job-stake': 'not-today' };

    expect(dayScreen(inputOf({ answers })).progress).toStrictEqual([
      { kind: 'answered' },
      { kind: 'answered' },
    ]);
  });

  it('has no segments on a day with no jobs', () => {
    expect(dayScreen(inputOf({ season: oneDay('2026-08-09', []) })).progress).toStrictEqual([]);
  });
});

describe('which day is shown', () => {
  it('is today whenever the season knows about today', () => {
    expect(dayScreen(inputOf()).date).toBe('2026-08-09');
  });

  it('falls back to the last day the season knows, and says so', () => {
    const screen = dayScreen(inputOf({ today: '2026-09-20' }));

    expect(screen.date).toBe('2026-08-09');
    expect(screen.notice).toStrictEqual({ kind: 'stale', lastKnown: '2026-08-09' });
  });

  it('derives every window state at the time of day it is now, on the day being shown', () => {
    const screen = dayScreen(inputOf({ clock: new Date(2026, 7, 9, 9, 30, 0) }));

    expect(screen.at.toISOString()).toBe('2026-08-09T09:30:00.000Z');
  });
});

describe('what the app says it could not check', () => {
  it('says nothing at all on a day it could reach and did have', () => {
    expect(dayScreen(inputOf()).notice).toBeNull();
  });

  it('says it has no signal when it could reach nothing', () => {
    const screen = dayScreen(inputOf({ reachability: 'unreachable' }));

    expect(screen.notice).toStrictEqual({ kind: 'offline', lastKnown: '2026-08-09' });
  });

  it('says the weather is old once the recording stops short of the day being shown', () => {
    // On the committed season itself, because this is the defect the recording
    // behind it was retaken for: the plan runs to the autumn frost and the
    // recording runs a week, so from the eighth day on the header has no weather
    // to draw. What the gardener must not get is the gap on its own.
    const dayAfterTheRecording = dateAfter(SEEDED_FORECAST_END);
    const screen = dayScreen(
      inputOf({
        season: loadSeason(),
        today: dayAfterTheRecording,
        clock: new Date(`${dayAfterTheRecording}T09:30:00.000Z`),
      }),
    );

    expect(screen.date).toBe(dayAfterTheRecording);
    expect(screen.weather).toBeNull();
    expect(screen.notice).toStrictEqual({ kind: 'stale', lastKnown: SEEDED_FORECAST_END });
  });

  it('says nothing while it has not yet found out, rather than guessing', () => {
    expect(dayScreen(inputOf({ reachability: 'unknown' })).notice).toBeNull();
  });

  it('says it on a recording that carries a later day but not this one', () => {
    // Measuring the recording's own last row against the day being shown said
    // the app knew today, so the header drew a gap and the strip said nothing.
    // A row after the day is not a row for it.
    const screen = dayScreen(
      inputOf({
        season: forecastCovering(['2026-08-08', '2026-08-10']),
        today: '2026-08-09',
      }),
    );

    expect(screen.weather).toBeNull();
    expect(screen.notice).toStrictEqual({ kind: 'stale', lastKnown: '2026-08-08' });
  });

  it('says nothing where no forecast has ever reached the phone, which is an open question', () => {
    // A place the source publishes nothing for. Both weather bands name the day
    // the app last knew something and there is no such day here, so there is no
    // sentence in the design system to draw and this app writes none. See
    // `notice.ts`, which is where that is recorded.
    const screen = dayScreen(inputOf({ season: forecastCovering([]) }));

    expect(screen.weather).toBeNull();
    expect(screen.notice).toBeNull();
  });

  it('puts a failed save above both, because it is the one the gardener can act on', () => {
    const screen = dayScreen(
      inputOf({ saveFailed: true, reachability: 'unreachable', today: '2026-09-20' }),
    );

    expect(screen.notice).toStrictEqual({ kind: 'failed' });
  });
});

describe('the day counting itself out loud', () => {
  it('says where in the day the job on the stage is', () => {
    const screen = dayScreen(inputOf());

    expect(screen.countLine).toBe('The first of two');
  });

  it('moves on with the stack', () => {
    const answers: Answers = { 'job-heat': 'done' };

    const screen = dayScreen(inputOf({ answers }));

    expect(screen.countLine).toBe('The second of two');
  });

  it('says how much is behind the card, under the card', () => {
    expect(dayScreen(inputOf()).afterLine).toBe('1 more after this');
  });

  it('says the last one is the last one, rather than counting nothing', () => {
    const answers: Answers = { 'job-heat': 'done' };

    expect(dayScreen(inputOf({ answers })).afterLine).toBe('The last one');
  });

  it('draws no after line once the day is finished, because there is no card', () => {
    const answers: Answers = { 'job-heat': 'done', 'job-stake': 'done' };

    expect(dayScreen(inputOf({ answers })).afterLine).toBeNull();
  });

  it('counts a day of one job without asking a gardener to count to one', () => {
    const oneJob: readonly CandidateSpec[] = [
      { id: 'job-stake', from: '2026-08-09', to: '2026-08-16' },
    ];

    const screen = dayScreen(inputOf({ season: oneDay('2026-08-09', oneJob) }));

    expect(screen.countLine).toBe('The only one today');
    expect(screen.afterLine).toBe('The last one');
  });

  it('says the day is done once every job has an answer', () => {
    const answers: Answers = { 'job-heat': 'done', 'job-stake': 'not-today' };

    expect(dayScreen(inputOf({ answers })).countLine).toBe('All two done');
  });

  it('says there is nothing rather than counting to zero on a quiet day', () => {
    const screen = dayScreen(inputOf({ season: oneDay('2026-08-09', []) }));

    expect(screen.countLine).toBe('Nothing today');
    expect(screen.afterLine).toBeNull();
  });
});

describe('the reason a quiet day gives for itself', () => {
  it('states it on the day with nothing on it', () => {
    const screen = dayScreen(inputOf({ season: oneDay('2026-08-09', []) }));

    expect(screen.stage.kind).toBe('rest');
    expect(screen.restReason).toBe(REST_REASON_NOTHING_CLOSING);
  });

  it('says nothing on a day with a job on it, which does not have to justify itself', () => {
    const screen = dayScreen(inputOf());

    expect(screen.stage.kind).toBe('working');
    expect(screen.restReason).toBeNull();
  });

  it('says nothing once the day is finished, which is a different sentence', () => {
    const answers: Answers = { 'job-heat': 'done', 'job-stake': 'done' };

    const screen = dayScreen(inputOf({ answers }));

    expect(screen.stage.kind).toBe('finished');
    expect(screen.restReason).toBeNull();
  });

  it('says nothing when there is no season behind the day at all', () => {
    // Not a quiet day: a day outside the season. The notice under the header is
    // what says so, and a reason here would be the screen justifying a garden it
    // knows nothing about.
    const screen = dayScreen(inputOf({ season: seasonOf([]) }));

    expect(screen.stage.kind).toBe('rest');
    expect(screen.restReason).toBeNull();
  });
});
