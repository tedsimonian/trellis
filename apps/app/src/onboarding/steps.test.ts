import { describe, expect, it } from 'vitest';

import { FLOW_KINDS, ONBOARDING_ROUTES, lineOf, progressOf, stepOf, totalSteps } from './steps';

/**
 * The one table both flows are counted off, and the promise it holds.
 *
 * "A progress bar with no number is a promise nobody made", so the number is
 * drawn on every screen of both flows. These are the claims that keep it true:
 * the count never grows part way through, the screens of one step all say the
 * same number, and the two flows differ by exactly the two answers that describe
 * the gardener rather than a place.
 *
 * **Nothing is drawn over anything since the captain's playtest of 5 September
 * 2026.** The whole catalogue was an overlay opened from the shortlist and what
 * was already growing was a second one, so two routes were reached by a flag
 * rather than by the flow and neither counted as a step. The catalogue is the
 * step in front of the shortlist now, which is the captain's own ask for "a step
 * before recommending plants", and the growing list went with the question that
 * opened it. So every route this file knows about is on one of the two lines,
 * and the claims about an overlay are claims about that being true.
 */

/** How many steps setting up a first garden promises. */
const FIRST_GARDEN_STEPS = 6;

/** How many adding a space promises, which is the same five minus the two carried over. */
const ANOTHER_SPACE_STEPS = 5;

/** Both flows, so every claim below is made about each of them. */
const BOTH = FLOW_KINDS;

/**
 * What the track is filled to, per step of the first flow.
 *
 * The six-step flow's own whole percentages, which is what the fraction is
 * checked against rather than the fraction being tabulated here.
 *
 * They were read off `scenario-onboarding.html` and they are not that card's any
 * more: it still draws seven steps and prints the count 7 on the progress bar of
 * every screen, where setting up has asked six since the captain's playtest of
 * 5 September 2026. The `Design system catch-up` table in
 * `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` carries that
 * divergence. The bar itself is untouched, so what is checked here is the
 * arithmetic the card draws rather than the count it draws it over.
 */
const DRAWN_PERCENT: readonly number[] = [17, 33, 50, 67, 83, 100];

/** The two answers adding a space never asks for, because the account holds them. */
const CARRIED_OVER = ['Live', 'Town', 'Found', 'Time'] as const;

describe('the step count both flows are drawn with', () => {
  it('promises six steps to set up and five to add a space', () => {
    expect(totalSteps('first-garden')).toBe(FIRST_GARDEN_STEPS);
    expect(totalSteps('another-space')).toBe(ANOTHER_SPACE_STEPS);
  });

  it.each(BOTH)('never asks %s to walk the same screen twice', (kind) => {
    const line = lineOf(kind);

    expect([...new Set(line)]).toStrictEqual([...line]);
  });

  it.each(BOTH)('walks the whole catalogue on the line %s takes, rather than over it', (kind) => {
    // The captain's own sixth ask of 5 September 2026: a step before anything is
    // recommended, where the gardener chooses the plants they want. It was an
    // overlay opened from the shortlist and closed again, so it was on neither
    // line and carried the shortlist's own step number.
    expect(lineOf(kind)).toContain('Plants');
  });

  it.each(BOTH)('puts the catalogue in front of the shortlist on %s', (kind) => {
    const line = lineOf(kind);
    expect(line.indexOf('Plants')).toBe(line.indexOf('Shortlist') - 1);
  });

  it.each(BOTH)('counts the catalogue and the shortlist as one step of %s', (kind) => {
    // One step rather than two, because the gardener chooses on one and reads
    // what the product suggests on the other, and the number a progress bar
    // promises is a number of questions rather than of screens.
    expect(stepOf(kind, 'Plants')).toBe(stepOf(kind, 'Shortlist'));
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

  it('fills the track to a whole percent of the steps the flow has', () => {
    // Every screen through `progressOf`, which is what the bar itself reads, so
    // the table is checked against the fraction the gardener is drawn rather
    // than against a second computation of it here. A run of screens collapses
    // to one entry because the screens of one step fill the track alike, which
    // is the claim above said as arithmetic.
    const filled = lineOf('first-garden').map((route) =>
      Math.round(progressOf('first-garden', route) * 100),
    );

    expect([...new Set(filled)]).toStrictEqual(DRAWN_PERCENT);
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
    // Every route, and no route reached any other way. There were two overlays
    // until 5 September 2026 and this claim had to name both of them by hand,
    // which is exactly what let a route stay in the table with nothing on either
    // line reaching it.
    const walked = new Set([...lineOf('first-garden'), ...lineOf('another-space')]);

    expect([...walked].sort()).toStrictEqual([...ONBOARDING_ROUTES].sort());
  });
});
