import { describe, expect, it } from 'vitest';

import { answersFrom, answersOn, completions, stamp, withAnswer, type AnswerLog } from './answers';

/** The instant every stamp in this file gets, so nothing here reads a clock. */
const HEARD_AT = new Date('2026-08-12T09:16:22.000Z');

/** One completion, filed on whichever day the test says the work happened. */
function done(taskId: string, effectiveOn: string, answeredOn = '2026-08-12'): AnswerLog[number] {
  return stamp({ answer: 'done', taskId, effectiveOn, answeredOn, source: 'picker' }, HEARD_AT);
}

/** One deferral, given on whichever day the test says. */
function deferred(taskId: string, answeredOn: string): AnswerLog[number] {
  return stamp({ answer: 'not-today', taskId, answeredOn }, HEARD_AT);
}

describe('the answer log', () => {
  it('keeps the day the work happened apart from the day we heard about it', () => {
    const record = done('job-basil', '2026-08-09');
    expect(record).toMatchObject({
      effectiveOn: '2026-08-09',
      answeredOn: '2026-08-12',
      occurredAt: HEARD_AT.toISOString(),
    });
  });

  it('appends rather than replacing, so nothing is ever edited', () => {
    const first = withAnswer([], deferred('job-basil', '2026-08-11'));
    const second = withAnswer(first, done('job-basil', '2026-08-12'));
    expect(second).toHaveLength(2);
    expect(second[0]).toBe(first[0]);
  });

  it('reads back what it wrote', () => {
    const log = withAnswer([], done('job-basil', '2026-08-09'));
    expect(answersFrom(JSON.stringify(log))).toEqual(log);
  });

  it('discards a stored value it cannot believe rather than repairing it', () => {
    expect(answersFrom(null)).toEqual([]);
    expect(answersFrom('not json')).toEqual([]);
    expect(answersFrom('[{"answer":"done","taskId":"x"}]')).toEqual([]);
    // A deferral has no day the work happened, so one carrying it is not a
    // deferral this version wrote.
    expect(
      answersFrom(
        '[{"answer":"not-today","taskId":"x","answeredOn":"2026-08-12","effectiveOn":"2026-08-12","occurredAt":"z"}]',
      ),
    ).toEqual([]);
  });
});

describe('the answers one day reads', () => {
  it('carries a completion forward, because the work is done', () => {
    const log = [done('job-basil', '2026-08-09', '2026-08-09')];
    expect(answersOn(log, '2026-08-12')['job-basil']).toBe('done');
  });

  it('scopes a deferral to the day it was given, because tomorrow is not for ever', () => {
    const log = [deferred('job-basil', '2026-08-11')];
    expect(answersOn(log, '2026-08-11')['job-basil']).toBe('not-today');
    expect(answersOn(log, '2026-08-12')['job-basil']).toBeUndefined();
  });

  it('takes the last answer for a job when there is more than one', () => {
    const log = [deferred('job-basil', '2026-08-12'), done('job-basil', '2026-08-12')];
    expect(answersOn(log, '2026-08-12')['job-basil']).toBe('done');
  });
});

describe('what the diary is written from', () => {
  it('is the completions and nothing else', () => {
    const log = [done('job-basil', '2026-08-09'), deferred('job-stake', '2026-08-12')];
    expect(completions(log).map((entry) => entry.taskId)).toEqual(['job-basil']);
  });

  it('drops a completion a later answer overtook', () => {
    const log = [done('job-basil', '2026-08-09'), deferred('job-basil', '2026-08-12')];
    expect(completions(log)).toEqual([]);
  });
});
