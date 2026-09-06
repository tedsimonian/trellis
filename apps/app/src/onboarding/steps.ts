/**
 * The routes each flow walks, and where each screen sits in the count the
 * gardener is shown.
 *
 * Two flows walk these screens. Setting up a first garden is six steps after
 * sign-in; adding a second space is five, because the two answers that describe
 * the gardener rather than a place are already known, which are where they live
 * and how much time they have.
 *
 * **The order is the captain's own, of 5 September 2026**: where the gardener
 * is, where they will grow, what they will grow in, how much time a week, how
 * much sun, and then the plants. Five things asked and a choice made, where the
 * most questions the flow could ask before that playtest was fifteen, because
 * the greenhouse question and the overhead question are exclusive on
 * `exposure`; `space.ts` carries what each dropped answer was replaced by.
 *
 * The count is drawn either way, because `scenario-onboarding.html` is explicit
 * that "a progress bar with no number is a promise nobody made". Step 3 of the
 * first flow takes several screens and every one of them still says `3 of 6`:
 * six is what the gardener was promised and a bar that grew to nine would break
 * it. The same holds for the second flow's own step 2.
 *
 * A stack, so back always works and Android's own back control works with it,
 * which is the card's React Native note. The question screens share one route
 * with an index, because which questions they ask depends on what the gardener
 * said they would plant in and a navigator cannot hold a route list that changes
 * shape.
 *
 * **`Grow` has a second screen and the questions do not.** A greenhouse cannot
 * be created without saying what kind of greenhouse it is, and the questions'
 * count is a contract that forbids a question nobody published, so `Greenhouse`
 * sits with the screen that asks where the gardener will grow. See `copy.ts`.
 *
 * **The last step is three screens and the first of them is the gardener's.**
 * The captain asked for "a step before recommending plants and allowing the
 * user to select the plants they want", so `Plants` is the whole catalogue and
 * it now stands ahead of `Shortlist` rather than behind it as an escape route.
 * `Route` sits in the same step, because how a crop is started is asked once per
 * picked crop the product could plan more than one way, so it repeats like the
 * space questions do and is drawn as part of choosing what to grow rather than
 * as a step of its own; see `route.ts`.
 *
 * **The photo route is not here.** `scenario-onboarding.html` draws a camera
 * control and a screen that reads three facts off the photograph, and this app
 * has no image understanding of any kind, so those three read-outs could only
 * be synthesised. The asked questions are the route this builds, and the card
 * that draws them is emphatic that they are "the real path, not a fallback":
 * the same facts, gathered by asking instead of by looking.
 * Whether the product ships without the camera or waits for a way to read a
 * picture is a decision above this code, and it is recorded rather than guessed.
 */

/** Every screen either flow can be on. */
export const ONBOARDING_ROUTES = [
  'Live',
  'Town',
  'Found',
  'Grow',
  'Greenhouse',
  'Question',
  'Time',
  'Sun',
  'Plants',
  'Shortlist',
  'Route',
  'Name',
] as const;

/** One screen of a flow. */
export type OnboardingRoute = (typeof ONBOARDING_ROUTES)[number];

/**
 * Both flows a gardener can walk.
 *
 * A list rather than a bare union, for the reason the route list is one: the
 * visual harness names a flow in a string it reads off device storage, and a
 * test that has to hold for both flows should not restate which two those are.
 */
export const FLOW_KINDS = ['first-garden', 'another-space'] as const;

/**
 * Which flow is being walked.
 *
 * Not a boolean, because the two differ in more than length: they start on
 * different screens, they end on different screens, and one of them asks a
 * question the other does not.
 */
export type FlowKind = (typeof FLOW_KINDS)[number];

/**
 * Each flow's steps in order, and every screen that counts as one of them.
 *
 * One table for both, because the order, the step number and the progress
 * fraction are three readings of the same fact and three tables would drift.
 * `flow.ts` reads it too, so what the gardener is told they are on and what the
 * way forward does cannot disagree.
 *
 * Every screen either flow walks is on it. There is no screen drawn over a step
 * any more and no screen that asks nothing: the plant list is the last step's
 * own first screen, and the two prefaces the flow opened with are gone.
 */
const STEPS: Readonly<Record<FlowKind, readonly (readonly OnboardingRoute[])[]>> = {
  'first-garden': [
    ['Live', 'Town', 'Found'],
    ['Grow', 'Greenhouse'],
    ['Question'],
    ['Time'],
    ['Sun'],
    ['Plants', 'Shortlist', 'Route'],
  ],
  'another-space': [
    ['Grow', 'Greenhouse'],
    ['Question'],
    ['Sun'],
    ['Plants', 'Shortlist', 'Route'],
    ['Name'],
  ],
};

/**
 * How many steps a flow promises, which is what the count counts to.
 *
 * @param kind - Which flow.
 * @returns The total.
 */
export function totalSteps(kind: FlowKind): number {
  return STEPS[kind].length;
}

/**
 * Which of a flow's steps a screen belongs to.
 *
 * A screen the flow never walks answers one, which is where its own first
 * screen sits. That is unreachable through `flow.ts`, which only ever hands
 * back a route the flow's own line holds, and it is a number rather than a
 * throw because a progress bar is not the place to raise a routing defect.
 *
 * @param kind - Which flow.
 * @param route - The screen.
 * @returns The step number the progress bar shows.
 */
export function stepOf(kind: FlowKind, route: OnboardingRoute): number {
  const at = STEPS[kind].findIndex((step) => step.includes(route));
  return at < 0 ? 1 : at + 1;
}

/**
 * How far along the track is filled, as a fraction of its width.
 *
 * The prototype draws the step over the total to the nearest whole percent, so
 * the fraction is computed rather than tabulated.
 *
 * @param kind - Which flow.
 * @param route - The screen.
 * @returns A number between nought and one.
 */
export function progressOf(kind: FlowKind, route: OnboardingRoute): number {
  return stepOf(kind, route) / totalSteps(kind);
}

/**
 * The screens a flow walks, in order.
 *
 * The line `flow.ts` steps along, and it is the step table flattened rather than
 * a second list: every screen either flow can be on is a step or part of one.
 *
 * @param kind - Which flow.
 * @returns Every screen on the line, in order.
 */
export function lineOf(kind: FlowKind): readonly OnboardingRoute[] {
  return STEPS[kind].flat();
}
