import { describe, expect, it } from 'vitest';

import { pairings } from './coverage.js';
import { DEVICE_HEIGHT, DEVICE_WIDTH } from './device.js';
import { DIVERGENCES } from './divergences.js';
import { excludedShare, registerFaults } from './register.js';

/**
 * The pairs whose counterpart carries no authority of its own, which is the only
 * thing a whole-picture entry is for.
 *
 * `garden-purpose` is judged against the prototype's onboarding step 5, and
 * `garden-plot.html` draws this screen as a card that deliberately takes three
 * of that screen's sentences away and its progress bar with them, so there is no
 * part of that drawing this screen is meant to match. `signin`'s counterpart is
 * a photograph of what this repository drew before the design system had a
 * sign-in card, so there is no part of it that judging the app against would
 * mean anything. Every other entry excuses the part of the screen its own
 * sentence is about, and both of these end the day their own drawing exists.
 */
const NOTHING_TO_JUDGE_AGAINST = ['garden-purpose', 'signin'];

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

  it('names the part of the screen it is about, except where nothing can be judged', () => {
    const wholePicture = DIVERGENCES.filter((entry) => entry.region === undefined);
    expect(wholePicture.map((entry) => entry.surface)).toEqual(NOTHING_TO_JUDGE_AGAINST);
  });

  it('leaves part of every other picture for the comparison to judge', () => {
    const shares = DIVERGENCES.filter((entry) => entry.region !== undefined).map((entry) =>
      excludedShare(entry, DEVICE_WIDTH, DEVICE_HEIGHT),
    );
    expect(Math.max(...shares)).toBeLessThan(1);
  });
});
