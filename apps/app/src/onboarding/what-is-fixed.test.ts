import { describe, expect, it } from 'vitest';

import { ONBOARDING_ROUTES, type OnboardingRoute } from './steps';
import { fixedQuestionLine } from './what-is-fixed';

/**
 * What stays as a gardener sets it, said at the moment they set it.
 *
 * There were three tellings until the captain's playtest of 5 September 2026 and
 * there are two. The preface screen in front of question one went that day,
 * along with `whatIsFixed` and every string it composed, so what is left here is
 * the band on each screen that asks one of the three; the space's own settings
 * is the other telling and `garden/space-settings.ts` holds it.
 *
 * Dropping the band as well would leave a permanent answer given with nothing
 * anywhere saying it was one, which is the failure the captain's rule of
 * 24 August 2026 was written against.
 */

describe('fixedQuestionLine', () => {
  /**
   * The screens that ask one of the three, which are the screens the band is on.
   *
   * Two of the three, because setting up stopped asking which way the bed faces
   * on 5 September 2026 and no screen asks it now.
   */
  const MARKED: readonly OnboardingRoute[] = ['Live', 'Town', 'Grow'];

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

  it('says nothing about which way the bed faces, because nothing asks it', () => {
    // The named loss of 5 September 2026: the third fixed answer is not asked at
    // all, so a bed is written with no bearing and the read-only row on its own
    // settings states that for the life of the space. There is no screen left
    // for a band about it to stand on.
    expect(ONBOARDING_ROUTES).not.toContain('Facing');
  });
});
