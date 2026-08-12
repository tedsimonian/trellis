import { describe, expect, it, vi } from 'vitest';

import type { AnswerLog, AnswerRecord } from './answers';
import {
  deliveryKey,
  outboxFrom,
  refusals,
  sendableOf,
  settledWithoutAsking,
  stillOwed,
  withDelivery,
  type Outbox,
} from './outbox';
import { drain, type SendOutcome } from './send';

/**
 * What the app owes the database, and what it does when it cannot reach one.
 *
 * A garden is a place with no signal in it, so every one of these is about the
 * offline case being ordinary rather than exceptional: an answer is a fact on
 * the device first and a row second, and nothing about the second may cost the
 * first.
 */

/** One completion, filed on the day the gardener named. */
function completion(taskId: string, at: string): AnswerRecord {
  return {
    answer: 'done',
    taskId,
    effectiveOn: '2026-08-09',
    answeredOn: '2026-08-11',
    occurredAt: at,
    source: 'picker',
  };
}

/** One decline, which is the answer only the confirmation card collects. */
function decline(taskId: string, at: string): AnswerRecord {
  return { answer: 'declined', taskId, answeredOn: '2026-08-11', occurredAt: at };
}

/** One deferral, which asks the database for nothing. */
function deferral(taskId: string, at: string): AnswerRecord {
  return { answer: 'not-today', taskId, answeredOn: '2026-08-11', occurredAt: at };
}

/** Every job is released until something says otherwise. */
const RELEASED = (): 'released' => 'released';

describe('what one answer asks the database for', () => {
  it('asks for nothing when the gardener put the job off', () => {
    // A deferral is scoped to the day it was given and says nothing about what
    // happened, and `task_status` has no value for a silence.
    expect(sendableOf(deferral('job', '2026-08-11T09:00:00.000Z'))).toBeNull();
  });

  it('sends a completion as the gardener completing it', () => {
    expect(sendableOf(completion('job', '2026-08-11T09:00:00.000Z'))).toEqual({
      taskId: 'job',
      status: 'completed',
      actor: 'user',
      reason: 'user_completed',
      // The start of the day they named, because the date is what they gave and
      // an hour inside it would be invented.
      effectiveAt: '2026-08-09T00:00:00.000Z',
    });
  });

  it('sends a decline as a fact rather than as a silence', () => {
    // `user_declined` and never `window_elapsed_no_response`. The enumeration
    // calls the first a fact and the second the one reason that marks an
    // assumption, and this is the whole difference the confirmation buys.
    expect(sendableOf(decline('job', '2026-08-11T09:00:00.000Z'))).toMatchObject({
      status: 'expired',
      actor: 'user',
      reason: 'user_declined',
    });
  });
});

describe('what is still owed', () => {
  const log: AnswerLog = [
    completion('a', '2026-08-11T09:00:00.000Z'),
    deferral('b', '2026-08-11T09:01:00.000Z'),
    decline('c', '2026-08-11T09:02:00.000Z'),
  ];

  it('leaves out the answers that ask for nothing', () => {
    expect(stillOwed(log, {}).map((record) => record.taskId)).toEqual(['a', 'c']);
  });

  it('leaves out anything that has finished travelling', () => {
    const sent = withDelivery({}, deliveryKey(log[0]!), 'sent');

    expect(stillOwed(log, sent).map((record) => record.taskId)).toEqual(['c']);
  });

  it('tells two answers about one job apart', () => {
    // A decline and then a completion the next morning are two answers about one
    // job, and only one of them has been sent. Keying on the job alone would
    // lose the second for ever.
    const twice: AnswerLog = [
      decline('a', '2026-08-11T09:00:00.000Z'),
      completion('a', '2026-08-12T09:00:00.000Z'),
    ];
    const sent = withDelivery({}, deliveryKey(twice[0]!), 'sent');

    expect(stillOwed(twice, sent)).toHaveLength(1);
  });
});

describe('the lattice the phone reads before it asks', () => {
  it('lets an ordinary answer through', () => {
    const sendable = sendableOf(completion('a', '2026-08-11T09:00:00.000Z'));

    expect(settledWithoutAsking('released', sendable!)).toBeNull();
  });

  it('treats a repeat as sent rather than as a failure', () => {
    // A phone that was in a garden with no signal retries what it could not
    // send. A retry that landed the first time has to leave the outbox.
    const sendable = sendableOf(completion('a', '2026-08-11T09:00:00.000Z'));

    expect(settledWithoutAsking('completed', sendable!)).toBe('sent');
  });

  it('refuses what the lattice would refuse, without spending a request on it', () => {
    const sendable = sendableOf(decline('a', '2026-08-11T09:00:00.000Z'));

    expect(settledWithoutAsking('completed', sendable!)).toEqual({
      refused: 'this job is already completed',
    });
  });
});

describe('draining it', () => {
  const log: AnswerLog = [
    completion('a', '2026-08-11T09:00:00.000Z'),
    completion('b', '2026-08-11T09:01:00.000Z'),
  ];

  it('sends everything owed and remembers that it did', async () => {
    const post = vi.fn((): Promise<SendOutcome> => Promise.resolve({ kind: 'written' }));
    const result = await drain(log, {}, RELEASED, post);

    expect(post).toHaveBeenCalledTimes(2);
    expect(result.owing).toBe(false);
  });

  it('stops at the first send the network could not carry', async () => {
    // The rest would fail the same way, and every attempt costs the phone a
    // request it could have kept.
    const post = vi.fn((): Promise<SendOutcome> => Promise.resolve({ kind: 'unreachable' }));
    const result = await drain(log, {}, RELEASED, post);

    expect(post).toHaveBeenCalledTimes(1);
    expect(result.owing).toBe(true);
    expect(result.outbox).toEqual({});
  });

  it('keeps a refusal rather than trying it again for ever', async () => {
    const post = vi.fn((): Promise<SendOutcome> =>
      Promise.resolve({ kind: 'refused', reason: 'already cancelled' }),
    );
    const result = await drain(log, {}, RELEASED, post);

    expect(result.owing).toBe(false);
    expect(refusals(log, result.outbox).map((each) => each.reason)).toEqual([
      'already cancelled',
      'already cancelled',
    ]);
  });

  it('asks nobody about a job it already knows is settled', async () => {
    const post = vi.fn((): Promise<SendOutcome> => Promise.resolve({ kind: 'written' }));
    const result = await drain(log, {}, () => 'completed', post);

    expect(post).not.toHaveBeenCalled();
    expect(result.owing).toBe(false);
  });

  it('sends an answer about a job it has never heard of', async () => {
    // The database is the authority. A season the phone has not caught up with
    // is not a reason to throw an answer away.
    const post = vi.fn((): Promise<SendOutcome> => Promise.resolve({ kind: 'written' }));
    await drain(log, {}, () => null, post);

    expect(post).toHaveBeenCalledTimes(2);
  });
});

describe('reading the store back', () => {
  it('starts empty rather than repaired when the value is nonsense', () => {
    // It costs one round of repeated sends and nothing else, and the lattice
    // answers a repeat as a repeat.
    expect(outboxFrom('not json at all')).toEqual({});
    expect(outboxFrom(null)).toEqual({});
  });

  it('keeps what it wrote', () => {
    const outbox: Outbox = { 'a:1': 'sent', 'b:2': { refused: 'already cancelled' } };

    expect(outboxFrom(JSON.stringify(outbox))).toEqual(outbox);
  });
});
