import { describe, expect, it } from 'vitest';

import { judgedSurfaces } from './coverage.js';
import { DIVERGENCES } from './divergences.js';
import { registerFaults } from './register.js';

/**
 * The register this repository ships, held to its own rules.
 *
 * `register.test.ts` proves the rules bite. This proves the entries obey them,
 * which is the check that catches the entry somebody adds in a hurry to make a
 * run go green. An entry with no authority is not an entry, and the fastest way
 * to prove that is to fail the build rather than to write it down again.
 *
 * The register is empty since the comparison was re-based on the app's own
 * screens, so the first of these says so outright: an entry appearing here again
 * is a decision somebody has to have made deliberately, and it should arrive
 * with this expectation changed in the same commit and the reason in the diff.
 */
describe('the shipped register', () => {
  it('excuses nothing', () => {
    expect(DIVERGENCES).toEqual([]);
  });

  it('reads', () => {
    expect(registerFaults(DIVERGENCES, new Set(judgedSurfaces('cards')))).toEqual([]);
  });
});
