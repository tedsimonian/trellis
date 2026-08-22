import { describe, expect, it } from 'vitest';

import {
  answersFrom,
  answersOn,
  completions,
  settledBefore,
  stamp,
  withAnswer,
  type AnswerLog,
} from './answers';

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

/** One decline, given on whichever day the test says. */
function declined(taskId: string, answeredOn: string): AnswerLog[number] {
  return stamp({ answer: 'declined', taskId, answeredOn }, HEARD_AT);
}

/** The gardener looking and saying the thing is not there yet. */
function notYet(taskId: string, answeredOn: string): AnswerLog[number] {
  return stamp({ answer: 'not-yet', taskId, answeredOn }, HEARD_AT);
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
    // Nor has a look at a plant a day the work happened on. Nothing happened:
    // the gardener went and looked, and the thing was not there.
    expect(
      answersFrom(
        '[{"answer":"not-yet","taskId":"x","answeredOn":"2026-08-12","effectiveOn":"2026-08-12","occurredAt":"z"}]',
      ),
    ).toEqual([]);
  });
});

describe('the fourth answer', () => {
  it('is kept as itself, because it is neither of the other two', () => {
    // "Not yet" is not a decline: the gardener has refused nothing and the
    // question will be asked again. It is not a deferral either: they did the
    // job, which was to go and look. Reading it as either would lose the one
    // thing it says, which is that the plant has not got there.
    const log = withAnswer([], notYet('question-shoots', '2026-08-12'));

    expect(log[0]?.answer).toBe('not-yet');
    expect(answersFrom(JSON.stringify(log))).toEqual(log);
  });

  it('carries no day the work happened, because nothing happened', () => {
    expect(notYet('question-shoots', '2026-08-12')).not.toHaveProperty('effectiveOn');
  });

  it('settles the card, so the gardener is not asked again the next morning', () => {
    // The whole of what it is for. The engine raises the question again when the
    // window it set runs out, which is days rather than tomorrow.
    const log = [notYet('question-shoots', '2026-08-09')];

    expect([...settledBefore(log, '2026-08-12')]).toStrictEqual(['question-shoots']);
  });

  it('files nothing in the diary, because there is nothing to write down', () => {
    const log = [notYet('question-shoots', '2026-08-09')];

    expect(completions(log)).toStrictEqual([]);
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

describe('the jobs a day no longer has to ask about', () => {
  it('holds a completion from an earlier day, so the job leaves the day', () => {
    const log = [done('job-basil', '2026-08-09', '2026-08-09')];
    expect([...settledBefore(log, '2026-08-12')]).toStrictEqual(['job-basil']);
  });

  it('holds a decline too, because a decline says the job is over', () => {
    const log = [declined('job-basil', '2026-08-09')];
    expect([...settledBefore(log, '2026-08-12')]).toStrictEqual(['job-basil']);
  });

  it('holds nothing on the day the answer was given, which is the day that counts it', () => {
    const log = [done('job-basil', '2026-08-09', '2026-08-09')];
    expect([...settledBefore(log, '2026-08-09')]).toStrictEqual([]);
  });

  it('never holds a deferral, because a deferred job has to ask again', () => {
    const log = [deferred('job-basil', '2026-08-09')];
    expect([...settledBefore(log, '2026-08-12')]).toStrictEqual([]);
  });

  it('reads the standing answer, so a deferral after a completion reopens the job', () => {
    const log = [
      done('job-basil', '2026-08-09', '2026-08-09'),
      deferred('job-basil', '2026-08-10'),
    ];
    expect([...settledBefore(log, '2026-08-12')]).toStrictEqual([]);
  });

  it('files a late completion on the day it was heard, not the day it happened', () => {
    // Pressed on the 12th about work done on the 9th. The job was still asking
    // on the 10th and the 11th, because nobody had said anything yet.
    const log = [done('job-basil', '2026-08-09', '2026-08-12')];
    expect([...settledBefore(log, '2026-08-11')]).toStrictEqual([]);
    expect([...settledBefore(log, '2026-08-13')]).toStrictEqual(['job-basil']);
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
