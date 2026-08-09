import { describe, expect, it } from 'vitest';

import { METRIC, candidateOf, seasonOf, type CandidateSpec } from './season.test-helper';
import type { Answers } from '../record/answers';
import { dayScreen, type DayInput } from './state';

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
  it('has one segment per job, filled as each is answered', () => {
    const screen = dayScreen(inputOf({ answers: { 'job-heat': 'done' } }));

    expect(screen.progress).toStrictEqual([
      { filled: true, weather: true },
      { filled: false, weather: false },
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

  it('says nothing while it has not yet found out, rather than guessing', () => {
    expect(dayScreen(inputOf({ reachability: 'unknown' })).notice).toBeNull();
  });

  it('puts a failed save above both, because it is the one the gardener can act on', () => {
    const screen = dayScreen(
      inputOf({ saveFailed: true, reachability: 'unreachable', today: '2026-09-20' }),
    );

    expect(screen.notice).toStrictEqual({ kind: 'failed' });
  });
});
