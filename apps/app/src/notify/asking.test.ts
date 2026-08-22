import { describe, expect, it } from 'vitest';

import type { AnswerLog } from '../record/answers';
import { hasEarnedTheQuestion, shouldAskNow } from './asking';

/**
 * When the app asks to be allowed to send anything.
 *
 * `scenario-notifications.html` is explicit: onboarding is the worst possible
 * place to ask, because nothing has happened yet that would justify it, and the
 * ask comes after the first completed task with the reason in front of it. Every
 * case here is that sentence read one clause at a time.
 */

/** A job the gardener finished. */
const DONE: AnswerLog[number] = {
  answer: 'done',
  taskId: 'task-1',
  effectiveOn: '2027-04-15',
  answeredOn: '2027-04-15',
  occurredAt: '2027-04-15T09:00:00.000Z',
  source: 'just-now',
};

/** A job the gardener put off. */
const NOT_TODAY: AnswerLog[number] = {
  answer: 'not-today',
  taskId: 'task-2',
  answeredOn: '2027-04-15',
  occurredAt: '2027-04-15T09:01:00.000Z',
};

/** A job the gardener said would not happen at all. */
const DECLINED: AnswerLog[number] = {
  answer: 'declined',
  taskId: 'task-3',
  answeredOn: '2027-04-15',
  occurredAt: '2027-04-15T09:02:00.000Z',
};

describe('what earns the question', () => {
  it('is not earned before anything has been finished', () => {
    expect(hasEarnedTheQuestion([])).toBe(false);
  });

  it('is earned by the first completed job', () => {
    expect(hasEarnedTheQuestion([DONE])).toBe(true);
  });

  it('is not earned by a deferral or a decline', () => {
    // Both are the gardener saying something about a job rather than the product
    // having been useful. Asking off the back of "not today" would be the app
    // taking a shrug as a success.
    expect(hasEarnedTheQuestion([NOT_TODAY, DECLINED])).toBe(false);
  });

  it('is earned by one completion among answers of every other kind', () => {
    expect(hasEarnedTheQuestion([NOT_TODAY, DONE, DECLINED])).toBe(true);
  });
});

describe('when the question is actually put up', () => {
  it('is put up once the first job is done and nothing has been asked yet', () => {
    expect(shouldAskNow([DONE], 'unknown', false)).toBe(true);
  });

  it('is not put up twice in one launch', () => {
    // The asynchronous ask has not answered yet, so the permission is still
    // unknown. Without this gate a second completion in the same tick would
    // raise a second dialog over the first.
    expect(shouldAskNow([DONE], 'unknown', true)).toBe(false);
  });

  it('is not put up again once the platform has an answer', () => {
    // The platform shows its dialog once and remembers for ever, so asking
    // again gets nothing, and a gardener who said no is not asked twice.
    expect(shouldAskNow([DONE], 'granted', false)).toBe(false);
    expect(shouldAskNow([DONE], 'denied', false)).toBe(false);
  });

  it('is not put up at launch, before anything has been finished', () => {
    expect(shouldAskNow([], 'unknown', false)).toBe(false);
  });
});
