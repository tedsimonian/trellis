import { describe, expect, it } from 'vitest';

import { ONBOARDING_ROUTES, type OnboardingRoute } from './steps';
import { fixedQuestionLine, whatIsFixed } from './what-is-fixed';

/**
 * What stays as a gardener sets it, said before they set it.
 *
 * The two halves of the telling are here: the screen at the head of the flow,
 * and the band on each of the screens that asks one of the three. What the
 * screen counts as is a question for `steps.test.ts`, which already holds that
 * a preface is not one of the seven.
 */

describe('whatIsFixed', () => {
  it('names three answers and no more, each with the reason it is one of them', () => {
    const screen = whatIsFixed('first-garden');

    expect(screen.fixed).toHaveLength(3);
    for (const answer of screen.fixed) {
      expect(answer.name.length).toBeGreaterThan(0);
      expect(answer.why.length).toBeGreaterThan(0);
    }
  });

  it('closes on where to go instead, so it never reads as a refusal', () => {
    // None of the three is a dead end: a bed somewhere else, a bed under glass
    // and a bed facing another way are each a new space, and a gardener may
    // have as many as they like.
    expect(whatIsFixed('first-garden').wayOut.length).toBeGreaterThan(0);
    expect(whatIsFixed('another-space').wayOut).toBe(whatIsFixed('first-garden').wayOut);
  });

  it('says the city is already answered only on the flow that does not ask for one', () => {
    expect(whatIsFixed('another-space').carried).not.toBeNull();
    expect(whatIsFixed('first-garden').carried).toBeNull();
  });

  it('names the question behind the control rather than acknowledging this one', () => {
    // The two flows go on to different screens, so the control says which.
    expect(whatIsFixed('first-garden').control).not.toBe(whatIsFixed('another-space').control);
  });
});

describe('fixedQuestionLine', () => {
  /** The screens that ask one of the three, which are the screens the band is on. */
  const MARKED: readonly OnboardingRoute[] = ['Live', 'Town', 'Grow', 'Facing'];

  it('is drawn on every screen that asks one of the three, and on no other', () => {
    const drawn = ONBOARDING_ROUTES.filter((route) => fixedQuestionLine(route) !== null);

    expect(drawn).toStrictEqual(MARKED);
  });

  it('says the same words on each of them, because three wordings would be three rules', () => {
    const said = new Set(MARKED.map((route) => fixedQuestionLine(route)));

    expect(said.size).toBe(1);
  });

  it('marks the typed town as well as the button, because both give the same answer', () => {
    // A gardener who refused the location permission types a town, and that
    // answer is as fixed as the one the button gives.
    expect(fixedQuestionLine('Town')).not.toBeNull();
  });

  it('says nothing on the screen that only states an answer already given', () => {
    expect(fixedQuestionLine('Found')).toBeNull();
  });
});
