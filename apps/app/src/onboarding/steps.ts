/**
 * The route onboarding walks, and where each screen sits in the count the
 * gardener is shown.
 *
 * Seven steps after sign-in, and the count is drawn, because
 * `scenario-onboarding.html` is explicit that "a progress bar with no number is
 * a promise nobody made". Step 3 takes several screens and every one of them
 * still says `3 of 7`: seven is what the gardener was promised and a bar that
 * grew to fourteen would break it.
 *
 * A stack, so back always works and Android's own back control works with it,
 * which is the card's React Native note. Step 3's screens share one route with
 * an index, because which questions step 3 asks depends on where the gardener
 * said they would grow and a navigator cannot hold a route list that changes
 * shape.
 *
 * **Step 2 has a second screen and step 3 does not.** A greenhouse cannot be
 * created without saying what kind of greenhouse it is, and step 3's count is a
 * contract that forbids a fifth question, so `Greenhouse` sits at step 2 where
 * the gardener is already saying where they will grow. See `copy.ts`.
 *
 * **Step 3's photo route is not here.** `scenario-onboarding.html` draws a
 * camera control and a screen that reads three facts off the photograph, and
 * this app has no image understanding of any kind, so those three read-outs
 * could only be synthesised. The four questions are the route this builds, and
 * the four-questions card is emphatic that they are "the real path, not a
 * fallback": the same four facts, gathered by asking instead of by looking.
 * Whether the product ships without the camera or waits for a way to read a
 * picture is a decision above this code, and it is recorded rather than guessed.
 */

/** Every screen the flow can be on, in the order it walks them. */
export const ONBOARDING_ROUTES = [
  'Live',
  'Town',
  'Found',
  'Grow',
  'Greenhouse',
  'Question',
  'ReadBack',
  'Facing',
  'Purpose',
  'Time',
  'Shortlist',
  'Plants',
] as const;

/** One screen of the flow. */
export type OnboardingRoute = (typeof ONBOARDING_ROUTES)[number];

/** How many steps the gardener is promised, which is what the count counts to. */
export const TOTAL_STEPS = 7;

/**
 * Which of the seven each screen belongs to.
 *
 * A `Record` rather than a lookup with a fallback, so a screen added to the
 * route list without a step fails to typecheck rather than drawing a bar at
 * nought.
 */
const STEP_OF_ROUTE: Readonly<Record<OnboardingRoute, number>> = {
  Live: 1,
  Town: 1,
  Found: 1,
  Grow: 2,
  Greenhouse: 2,
  Question: 3,
  ReadBack: 3,
  Facing: 4,
  Purpose: 5,
  Time: 6,
  Shortlist: 7,
  Plants: 7,
};

/**
 * Which of the seven steps a screen belongs to.
 *
 * @param route - The screen.
 * @returns The step number the progress bar shows.
 */
export function stepOf(route: OnboardingRoute): number {
  return STEP_OF_ROUTE[route];
}

/**
 * How far along the track is filled, as a fraction of its width.
 *
 * The prototype draws 14, 29, 43, 57, 71, 86 and 100 percent for the seven
 * steps, which is the step over the total to the nearest whole percent, so the
 * fraction is computed rather than tabulated.
 *
 * @param route - The screen.
 * @returns A number between nought and one.
 */
export function progressOf(route: OnboardingRoute): number {
  return stepOf(route) / TOTAL_STEPS;
}
