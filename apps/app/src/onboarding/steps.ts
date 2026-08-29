/**
 * The routes each flow walks, and where each screen sits in the count the
 * gardener is shown.
 *
 * Two flows walk these screens. Setting up a first garden is seven steps after
 * sign-in; adding a second space is six, because the two answers that describe
 * the gardener rather than a place are already known. `garden-plot.html` is
 * explicit about which six and why: "six asked, two carried over", and the two
 * carried over are where the gardener lives and how much time they have.
 *
 * The count is drawn either way, because `scenario-onboarding.html` is explicit
 * that "a progress bar with no number is a promise nobody made". Step 3 of the
 * first flow takes several screens and every one of them still says `3 of 7`:
 * seven is what the gardener was promised and a bar that grew to fourteen would
 * break it. The same holds for the second flow's own step 2.
 *
 * A stack, so back always works and Android's own back control works with it,
 * which is the card's React Native note. The question screens share one route
 * with an index, because which questions they ask depends on where the gardener
 * said they would grow and a navigator cannot hold a route list that changes
 * shape.
 *
 * **`Grow` has a second screen and the questions do not.** A greenhouse cannot
 * be created without saying what kind of greenhouse it is, and the questions'
 * count is a contract that forbids a question nobody published, so `Greenhouse`
 * sits with the screen that asks where the gardener will grow. See `copy.ts`.
 *
 * **`Route` sits inside the step the shortlist heads, for the same reason.** How
 * a crop is started is asked once per picked crop the product could plan more
 * than one route for, so it repeats like the space questions do and it is drawn
 * as part of choosing what to grow rather than as a step of its own. Making it
 * an eighth step would renumber every screen of the flow and break the promise
 * the counter makes; see `route.ts` for what it asks and why.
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
  'Fixed',
  'Live',
  'Town',
  'Found',
  'Grow',
  'Greenhouse',
  'Question',
  'Growing',
  'ReadBack',
  'Facing',
  'Purpose',
  'Time',
  'Shortlist',
  'Plants',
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
 * The escape route behind every shortlist, which is not a step of either flow.
 *
 * `scenario-plant-list.html` calls it "the screen behind the escape route on
 * every shortlist", so it is drawn over whichever step is up and closed again
 * rather than walked to. It carries the step number of the shortlist it opened
 * from, which is why it sits in that step's own row below.
 */
export const OVERLAY_ROUTE: OnboardingRoute = 'Plants';

/**
 * Every screen that is drawn over a step rather than walked to.
 *
 * Two of them, and both are a list of crops opened from a question and closed
 * again. `Plants` is the escape route behind every shortlist; `Growing` is what
 * question six's second screen opens when the gardener says something is already
 * in the container, and it carries that question's own step number for the same
 * reason.
 *
 * A list rather than the one route, because `lineOf` has to leave both off the
 * line the flow steps along: a step forward from question six has to reach the
 * read-back, not a screen that was never walked to.
 */

/** The second of those two, named so the visual harness can stand the flow on it. */
export const GROWING_ROUTE: OnboardingRoute = 'Growing';

const OVERLAY_ROUTES: readonly OnboardingRoute[] = [OVERLAY_ROUTE, GROWING_ROUTE];

/**
 * The screen that says what stays as the gardener sets it, which asks nothing.
 *
 * The captain settled it on 24 August 2026 and `scenario-what-is-fixed.html`
 * draws it: three answers about a bed are set for the life of that bed, and the
 * gardener is told so **before they answer them** rather than finding out months
 * later. So it stands at the head of both flows.
 *
 * It is not a step, and the card is emphatic about why: setting up promises
 * seven steps and shows the count "because a progress bar with no number is a
 * promise nobody made". This screen answers no question, so counting it would
 * break that promise in the other direction, telling the gardener there are
 * eight questions and asking seven. It is on the line and out of the table, so
 * `totalSteps` is untouched and `1 of 7` still means what it meant.
 */
const PREFACE_ROUTE: OnboardingRoute = 'Fixed';

/**
 * Whether a screen is one of the steps the gardener is counting.
 *
 * The preface alone is not, and it is asked here rather than in the drawing so
 * the counter and the line read one answer.
 *
 * @param route - The screen.
 * @returns False on the screen that asks nothing.
 */
export function countsAsAStep(route: OnboardingRoute): boolean {
  return route !== PREFACE_ROUTE;
}

/**
 * Each flow's steps in order, and every screen that still counts as one of them.
 *
 * One table for both, because the order, the step number and the progress
 * fraction are three readings of the same fact and three tables would drift.
 * `flow.ts` reads it too, so what the gardener is told they are on and what the
 * way forward does cannot disagree.
 *
 * The second flow's order is `garden-plot.html`'s own table, top to bottom:
 * where you grow, the space, which way it faces, what it is for, what to grow,
 * and name it. Where you live and how much time are absent because they are
 * account level and already answered.
 */
const STEPS: Readonly<Record<FlowKind, readonly (readonly OnboardingRoute[])[]>> = {
  'first-garden': [
    ['Live', 'Town', 'Found'],
    ['Grow', 'Greenhouse'],
    ['Question', 'Growing', 'ReadBack'],
    ['Facing'],
    ['Purpose'],
    ['Time'],
    ['Shortlist', 'Plants', 'Route'],
  ],
  'another-space': [
    ['Grow', 'Greenhouse'],
    ['Question', 'Growing', 'ReadBack'],
    ['Facing'],
    ['Purpose'],
    ['Shortlist', 'Plants', 'Route'],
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
 * The prototype draws 14, 29, 43, 57, 71, 86 and 100 percent for the first
 * flow's seven steps, which is the step over the total to the nearest whole
 * percent, so the fraction is computed rather than tabulated.
 *
 * @param kind - Which flow.
 * @param route - The screen.
 * @returns A number between nought and one.
 */
export function progressOf(kind: FlowKind, route: OnboardingRoute): number {
  return stepOf(kind, route) / totalSteps(kind);
}

/**
 * The screens a flow walks, in order, with the overlay left out.
 *
 * The line `flow.ts` steps along. The overlay is not on it because it is opened
 * and closed rather than walked to, so a step forward from the shortlist has to
 * reach whatever follows the shortlist.
 *
 * @param kind - Which flow.
 * @returns Every screen on the line, in order.
 */
export function lineOf(kind: FlowKind): readonly OnboardingRoute[] {
  return [PREFACE_ROUTE, ...STEPS[kind].flat().filter((route) => !OVERLAY_ROUTES.includes(route))];
}
