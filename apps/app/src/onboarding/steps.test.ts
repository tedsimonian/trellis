import { describe, expect, it } from 'vitest';

import {
  FLOW_KINDS,
  ONBOARDING_ROUTES,
  OVERLAY_ROUTE,
  lineOf,
  progressOf,
  stepOf,
  totalSteps,
} from './steps';

/**
 * The one table both flows are counted off, and the promise it holds.
 *
 * "A progress bar with no number is a promise nobody made", so the number is
 * drawn on every screen of both flows. These are the claims that keep it true:
 * the count never grows part way through, the screens of one step all say the
 * same number, and the two flows differ by exactly the two answers that describe
 * the gardener rather than a place.
 */

/** How many steps setting up a first garden promises. */
const FIRST_GARDEN_STEPS = 7;

/** How many adding a space promises, which is the same six minus the two carried over. */
const ANOTHER_SPACE_STEPS = 6;

/** Both flows, so every claim below is made about each of them. */
const BOTH = FLOW_KINDS;

/**
 * What the prototype's own track is filled to, per step of the first flow.
 *
 * Read off `scenario-onboarding.html` as whole percentages, which is what the
 * fraction is checked against rather than the fraction being tabulated here.
 */
const DRAWN_PERCENT: readonly number[] = [14, 29, 43, 57, 71, 86, 100];

/** The two answers adding a space never asks for, because the account holds them. */
const CARRIED_OVER = ['Live', 'Town', 'Found', 'Time'] as const;

describe('the step count both flows are drawn with', () => {
  it('promises seven steps to set up and six to add a space', () => {
    expect(totalSteps('first-garden')).toBe(FIRST_GARDEN_STEPS);
    expect(totalSteps('another-space')).toBe(ANOTHER_SPACE_STEPS);
  });

  it.each(BOTH)('never asks %s to walk the same screen twice', (kind) => {
    const line = lineOf(kind);

    expect([...new Set(line)]).toStrictEqual([...line]);
  });

  it.each(BOTH)('leaves the plant list off the line %s walks', (kind) => {
    // Opened over whichever step is up and closed again, so a step forward from
    // the shortlist has to reach whatever follows the shortlist.
    expect(lineOf(kind)).not.toContain(OVERLAY_ROUTE);
  });

  it('gives the plant list the step number of the shortlist it opened from', () => {
    for (const kind of BOTH) {
      expect(stepOf(kind, OVERLAY_ROUTE)).toBe(stepOf(kind, 'Shortlist'));
    }
  });

  it.each(BOTH)('keeps every step of %s inside the number it promised', (kind) => {
    for (const route of lineOf(kind)) {
      expect(stepOf(kind, route)).toBeGreaterThanOrEqual(1);
      expect(stepOf(kind, route)).toBeLessThanOrEqual(totalSteps(kind));
    }
  });

  it.each(BOTH)('never goes backwards along the line %s walks', (kind) => {
    const steps = lineOf(kind).map((route) => stepOf(kind, route));

    expect(steps).toStrictEqual([...steps].sort((a, b) => a - b));
  });

  it.each(BOTH)('fills the track completely on the last screen of %s', (kind) => {
    const last = lineOf(kind).at(-1);
    if (last === undefined) throw new Error('A flow with no screens on it.');

    expect(progressOf(kind, last)).toBe(1);
  });

  it('fills the track to the percentages the prototype draws', () => {
    const drawn = DRAWN_PERCENT.map((percent) => percent / 100);
    const steps = Array.from({ length: totalSteps('first-garden') }, (_unused, at) => at + 1);

    expect(
      steps.map((step) => Math.round((step / totalSteps('first-garden')) * 100) / 100),
    ).toStrictEqual(drawn.map((fraction) => Math.round(fraction * 100) / 100));
  });

  it('never asks a second space where it is or how long a week is', () => {
    // The two account-level answers, which is the whole of what makes the second
    // flow shorter. Asking per space would let two spaces each claim an hour a
    // week from a gardener who has one.
    for (const route of CARRIED_OVER) expect(lineOf('another-space')).not.toContain(route);
  });

  it('asks a second space what to call it, which setting up never does', () => {
    // The first garden takes its name from the container it is in, because there
    // is nothing yet to tell it apart from. A second space is named so the
    // carousel and the diary can say which one a job is in.
    expect(lineOf('another-space')).toContain('Name');
    expect(lineOf('first-garden')).not.toContain('Name');
  });

  it('draws every screen either flow can be on', () => {
    // Both overlays, because neither is on the line either flow steps along:
    // the escape route behind every shortlist, and the list behind question
    // six's second screen.
    const walked = new Set([
      ...lineOf('first-garden'),
      ...lineOf('another-space'),
      OVERLAY_ROUTE,
      'Growing' as const,
    ]);

    expect([...walked].sort()).toStrictEqual([...ONBOARDING_ROUTES].sort());
  });
});
