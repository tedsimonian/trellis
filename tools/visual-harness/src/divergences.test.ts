import { describe, expect, it } from 'vitest';

import { pairings } from './coverage.js';
import { DIVERGENCES } from './divergences.js';
import { registerFaults } from './register.js';

/**
 * The register this repository ships, held to its own rules.
 *
 * `register.test.ts` proves the rules bite. This proves the entries obey them,
 * which is the check that catches the entry somebody adds in a hurry to make a
 * run go green. An entry with no authority is not an entry, and the fastest way
 * to prove that is to fail the build rather than to write it down again.
 */
describe('the shipped register', () => {
  it('reads', () => {
    expect(registerFaults(DIVERGENCES, new Set(pairings().map((pair) => pair.app)))).toEqual([]);
  });

  it('gives every entry an authority that names a decision', () => {
    const unauthorised = DIVERGENCES.filter(
      (entry) => !('pullRequest' in entry.authority) && !('captain' in entry.authority),
    );
    expect(unauthorised.map((entry) => entry.surface)).toEqual([]);
  });

  it('says something a person can read about each one', () => {
    const shortest = Math.min(...DIVERGENCES.map((entry) => entry.says.length));
    expect(shortest).toBeGreaterThan('It differs.'.length);
  });
});
