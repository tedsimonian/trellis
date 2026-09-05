import { THIS_ONE_STAYS } from './copy';
import type { OnboardingRoute } from './steps';

/**
 * What stays as a gardener sets it, said at the moment they set it.
 *
 * The captain settled the rule on 24 August 2026: three answers about a garden
 * space are set for the life of that space, and the gardener is told so before
 * they answer them rather than finding out months later.
 *
 * **It was told three times until 5 September 2026 and it is told twice now.**
 * The first telling was a preface screen in front of question one, drawn by
 * `scenario-what-is-fixed.html`, and the captain's playtest of that day is what
 * took it out: "way too many questions and too many words and too much
 * information in general". A whole screen read before anything is asked is the
 * plainest case of that, and it was the one telling of the three that stood
 * furthest from the answer it was about.
 *
 * So what is left is the two tellings that stand where the answer is: one band
 * on each screen that asks one of them, at the moment it is asked, and the
 * space's own settings, which is the telling a gardener reads when they come
 * looking. Dropping the band as well would leave a permanent answer given with
 * nothing anywhere saying it was one, which is the failure the captain's rule
 * was written against; `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md`
 * stages the loss of the preface for the design system.
 */

/**
 * The screens that ask one of the three, which are the screens the band is on.
 *
 * `Live` is where the gardener lives and `Grow` is whether the bed is under
 * cover. `Town` is on the list because it is the other way into the same
 * answer: a gardener who refused the location permission types a town, and that
 * answer is as fixed as the one the button gives.
 *
 * `Found` is deliberately not, because it states an answer already given rather
 * than asking for one, and the band belongs at the moment of the answer.
 *
 * The third of the three is which way the bed faces, and setting up no longer
 * asks it at all, so no screen here carries its band; see `space.ts` for what
 * the space is written with instead.
 */
const ASKS_A_FIXED_QUESTION: readonly OnboardingRoute[] = ['Live', 'Town', 'Grow'];

/**
 * The band on a screen, or null where the screen asks nothing that is fixed.
 *
 * The same twenty-nine characters on each of them, because three wordings would
 * read as three different rules. It is a fact about the answer being given, so
 * it is drawn in the hue this system uses for a fact rather than for a warning.
 *
 * It is deliberately absent from the questions that can be changed: a band on
 * every screen is a band nobody reads, and a band saying *you can change this
 * later* is reassurance about a thing that was never at risk. The fixed ones are
 * marked and the rest are silent, which is what makes the mark mean something.
 *
 * On the flow that adds a bed the city is the account's and is not asked, so the
 * two location screens are never reached there and the band never shows on one.
 *
 * @param route - The screen being drawn.
 * @returns The sentence, or null.
 */
export function fixedQuestionLine(route: OnboardingRoute): string | null {
  return ASKS_A_FIXED_QUESTION.includes(route) ? THIS_ONE_STAYS : null;
}
