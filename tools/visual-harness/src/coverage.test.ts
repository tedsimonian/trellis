import { describe, expect, it } from 'vitest';

import { counterpartOf, pairings, unpaired, WITHOUT_COUNTERPART } from './coverage.js';
import { APP_SURFACES, PROTOTYPE_SURFACES } from './surfaces.js';

/**
 * Coverage is the claim this instrument makes about itself, so it is the claim
 * held hardest.
 *
 * A comparison that judges twenty pairs and says nothing about the twenty-eight
 * surfaces it never looked at reads as "everything was checked". That is the
 * failure the whole coverage account exists to end, and it is a failure that
 * arrives by drift rather than by decision: a surface gains a counterpart, the
 * hand-written list of surfaces with none is never revisited, and from then on a
 * real pair is skipped silently and the count that would have shown it is wrong
 * by one in the direction that hides it.
 *
 * So the list of surfaces with no counterpart is checked against the two surface
 * tables rather than trusted. Every name on it has to exist, none of them may be
 * in a pair, and every surface in neither a pair nor the list is a failure with
 * the name printed.
 */
describe('the surfaces with no counterpart', () => {
  it('names surfaces that are really in their own catalogue', () => {
    const known = {
      proto: new Set(PROTOTYPE_SURFACES.map((surface) => surface.name)),
      app: new Set(APP_SURFACES.map((surface) => surface.name)),
    };
    const unknown = WITHOUT_COUNTERPART.filter((entry) => !known[entry.side].has(entry.surface));
    expect(unknown.map((entry) => `${entry.side}:${entry.surface}`)).toEqual([]);
  });

  it('names each surface once', () => {
    const keys = WITHOUT_COUNTERPART.map((entry) => `${entry.side}:${entry.surface}`);
    expect(keys).toHaveLength(new Set(keys).size);
  });

  it('gives every one of them a reason', () => {
    const silent = WITHOUT_COUNTERPART.filter((entry) => entry.why.trim().length === 0);
    expect(silent.map((entry) => entry.surface)).toEqual([]);
  });

  it('claims nothing that is in a pair, so a surface that gains one is not skipped', () => {
    const wrong = WITHOUT_COUNTERPART.filter((entry) =>
      entry.side === 'app'
        ? counterpartOf(entry.surface) !== null
        : pairings().some((pair) => pair.proto === entry.surface),
    );
    expect(wrong.map((entry) => `${entry.side}:${entry.surface}`)).toEqual([]);
  });

  it('accounts for every surface of both catalogues', () => {
    const declared = new Set(WITHOUT_COUNTERPART.map((entry) => `${entry.side}:${entry.surface}`));
    const missing = [
      ...unpaired('proto').map((name) => `proto:${name}`),
      ...unpaired('app').map((name) => `app:${name}`),
    ].filter((key) => !declared.has(key));
    expect(missing).toEqual([]);
  });
});

describe('the pairing', () => {
  it('judges an app surface against a prototype surface that exists', () => {
    const names = new Set(PROTOTYPE_SURFACES.map((surface) => surface.name));
    const dangling = pairings().filter((pair) => !names.has(pair.proto));
    expect(dangling.map((pair) => `${pair.app} against ${pair.proto}`)).toEqual([]);
  });

  it('names each app surface once, because a picture is judged once', () => {
    const named = pairings().map((pair) => pair.app);
    expect(named).toHaveLength(new Set(named).size);
  });

  it('lets one prototype surface answer for more than one app screen', () => {
    const shared = pairings().filter((pair) => pair.proto === 'onboarding-5');
    expect(shared.map((pair) => pair.app)).toEqual(['garden-purpose', 'onboarding-purpose']);
  });

  it('judges each of the four questions against the prototype step that asks it', () => {
    expect(
      [1, 2, 3, 4].map((question) => counterpartOf(`onboarding-question-${String(question)}`)),
    ).toEqual(['onboarding-3', 'onboarding-3-q2', 'onboarding-3-q3', 'onboarding-3-q4']);
  });

  it('pairs on the name where the two catalogues agree on one', () => {
    expect(counterpartOf('tasks')).toBe('tasks');
  });

  it('pairs on what SURFACES.md states where they do not', () => {
    expect(counterpartOf('garden')).toBe('garden-space');
  });

  it('pairs nothing the prototype does not draw', () => {
    expect(counterpartOf('account')).toBeNull();
  });

  /**
   * The one case the same-name fallback gets wrong, and the reason it is stated
   * rather than left to the fallback.
   *
   * The prototype has a surface of this name and it is still not the thing to
   * judge the app's picture against: the app's is scrolled to the disclosed
   * quiet panel, because the app draws that panel several hundred rows below the
   * fold, and the prototype is never scrolled. Judged at the head instead, the
   * app's two pictures of the allotment were byte for byte identical, so the
   * comparison counted one surface's drift twice and neither measurement said
   * anything about the panel.
   */
  it('pairs nothing with a picture the prototype cannot be scrolled to match', () => {
    expect(counterpartOf('garden-allotment-quiets')).toBeNull();
  });

  it('says so on both sides, so neither picture is silently skipped', () => {
    const stated = WITHOUT_COUNTERPART.filter(
      (entry) => entry.surface === 'garden-allotment-quiets',
    );

    expect(stated.map((entry) => entry.side)).toEqual(['proto', 'app']);
  });

  it('goes on judging the head of that space, which is the picture beside it', () => {
    expect(counterpartOf('garden-allotment')).toBe('garden-allotment');
  });
});
