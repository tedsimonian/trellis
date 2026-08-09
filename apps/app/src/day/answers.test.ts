import { describe, expect, it } from 'vitest';

import { answersFrom, answersKey, withAnswer } from './answers';

describe('where a day of answers is kept', () => {
  it('is keyed by the day, which is the unit the screen works in', () => {
    expect(answersKey('2026-08-09')).toBe('trellis.day-answers.v1.2026-08-09');
  });
});

describe('reading what was answered', () => {
  it('reads back what was written', () => {
    const stored = JSON.stringify({ 'task-1': 'done', 'task-2': 'not-today' });

    expect(answersFrom(stored)).toStrictEqual({ 'task-1': 'done', 'task-2': 'not-today' });
  });

  it('starts the day empty when there is nothing stored', () => {
    expect(answersFrom(null)).toStrictEqual({});
  });

  it('discards a stored value it cannot believe rather than repairing it', () => {
    expect(answersFrom('{ not json')).toStrictEqual({});
    expect(answersFrom(JSON.stringify({ 'task-1': 'maybe' }))).toStrictEqual({});
    expect(answersFrom(JSON.stringify(4))).toStrictEqual({});
  });
});

describe('answering a job', () => {
  it('adds the answer without touching the others', () => {
    const answers = withAnswer({ 'task-1': 'done' }, 'task-2', 'not-today');

    expect(answers).toStrictEqual({ 'task-1': 'done', 'task-2': 'not-today' });
  });

  it('leaves the set it was given alone', () => {
    const before = { 'task-1': 'done' } as const;

    withAnswer(before, 'task-2', 'done');

    expect(before).toStrictEqual({ 'task-1': 'done' });
  });
});
