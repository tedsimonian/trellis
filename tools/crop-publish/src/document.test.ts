import { describe, expect, it } from 'vitest';

import { canonicalJson } from './document.js';

describe('canonicalJson', () => {
  it('reads two objects that differ only in key order as the same text', () => {
    expect(canonicalJson({ b: 1, a: 2 })).toBe(canonicalJson({ a: 2, b: 1 }));
  });

  it('sorts the keys of nested objects too, because jsonb reorders every level', () => {
    expect(canonicalJson({ outer: { z: 1, a: { y: 2, b: 3 } } })).toBe(
      '{"outer":{"a":{"b":3,"y":2},"z":1}}',
    );
  });

  it('keeps array order, because in a curated record the order is data', () => {
    expect(canonicalJson({ flower_sexes: ['male', 'female'] })).toBe(
      '{"flower_sexes":["male","female"]}',
    );
    expect(canonicalJson(['b', 'a'])).not.toBe(canonicalJson(['a', 'b']));
  });

  it('still tells two different values apart', () => {
    expect(canonicalJson({ a: 1 })).not.toBe(canonicalJson({ a: 2 }));
  });
});
