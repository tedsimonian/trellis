import { describe, expect, it } from 'vitest';

import { marksFrom, nextMark, withMark } from './marks';

/**
 * What the gardener has said about owning what a plant needs.
 *
 * Three states, because unknown is not the same as fine, and a stored value this
 * version cannot believe is discarded rather than repaired.
 */

describe('marksFrom', () => {
  it('starts from nothing when nothing has been stored', () => {
    expect(marksFrom(null)).toStrictEqual({});
  });

  it('reads back what was stored', () => {
    expect(marksFrom('{"planting":"have_it"}')).toStrictEqual({ planting: 'have_it' });
  });

  it('discards a value it cannot believe, which puts every planting back to not said', () => {
    expect(marksFrom('nonsense')).toStrictEqual({});
    expect(marksFrom('{"planting":"owns_one"}')).toStrictEqual({});
  });
});

describe('nextMark', () => {
  it('moves between the only two answers a gardener has', () => {
    expect(nextMark('have_it')).toBe('need_it');
    expect(nextMark('need_it')).toBe('have_it');
  });

  it('never returns to not said, which nobody means to say', () => {
    expect(nextMark('not_said')).toBe('have_it');
  });
});

describe('withMark', () => {
  it('leaves the set it was given alone', () => {
    const before = { one: 'have_it' } as const;
    const after = withMark(before, 'two', 'need_it');
    expect(before).toStrictEqual({ one: 'have_it' });
    expect(after).toStrictEqual({ one: 'have_it', two: 'need_it' });
  });
});
