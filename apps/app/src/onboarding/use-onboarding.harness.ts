import type { OnboardingAnswers } from './answers';
import { ANSWERED, SEEDED_ANSWERS } from './harness-answers';
import { questionsFor } from './questions';
import {
  FLOW_KINDS,
  GROWING_ROUTE,
  ONBOARDING_ROUTES,
  OVERLAY_ROUTE,
  type FlowKind,
  type OnboardingRoute,
} from './steps';
import {
  startFor,
  useOnboarding as useRealOnboarding,
  type FlowOptions,
  type OnboardingHandle,
  type OnboardingState,
} from './use-onboarding.ts';

/**
 * Onboarding, opened on any one of its screens, so the harness can photograph
 * them.
 *
 * `metro.config.js` resolves this file in place of `use-onboarding.ts` when the
 * visual harness asks it to, and never otherwise. Without it only the first
 * screen has a picture: every screen after it is behind a device location fix
 * and two network lookups, and a browser has neither.
 *
 * **It delegates unless it is asked not to.** Off the flag this is the real
 * hook with the real starting state, so a build without this file walks exactly
 * what a gardener walks.
 *
 * What it does not stand in for is the flow itself. The reducer, the route
 * table and every screen are the real ones: this changes only where the flow is
 * standing when the shutter opens.
 *
 * **What has been answered by then is `harness-answers.ts`**, which is the half
 * of this that decides rather than wires: what the gardener said, which crops
 * are ticked, and the day those ticks were chosen against. It is an ordinary
 * pure module so that day can be held to a test, which is what
 * `harness-answers-pin.test.ts` does.
 *
 * **The import above names its own file, and every stand-in does.** It is the
 * one request in this app that carries an extension, because it is the one
 * request the resolver must not redirect back to the file making it. See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/** Where the harness names the screen it wants. Device storage, as the others are. */
export const HARNESS_ONBOARDING_KEY = 'trellis.harness.onboarding.v1';

/** What sits between a route and the question index in the flag's value. */
const FLAG_SEPARATOR = ':';

/** How many parts a flag has when it names a question of step three. */
const FLAG_PARTS_WITH_QUESTION = 2;

/**
 * What sits between the flow and the screen, where the flag names a flow.
 *
 * A second separator rather than a third part of the first, because the two say
 * different kinds of thing: `another-space/Grow` is a screen of a named flow,
 * and `Question:2` is a screen with an index into it. A flag that names no flow
 * takes the one the screen asked for, which is setting up.
 */
const FLAG_FLOW_SEPARATOR = '/';

/** How many parts a flag has when it names a flow as well as a screen. */
const FLAG_PARTS_WITH_FLOW = 2;

/** Whether this is a route the flow has, so a mistyped flag draws nothing odd. */
function isRoute(name: string | undefined): name is OnboardingRoute {
  return name !== undefined && (ONBOARDING_ROUTES as readonly string[]).includes(name);
}

/** Whether this is one of the two flows, for the same reason. */
function isFlowKind(name: string | undefined): name is FlowKind {
  return name !== undefined && (FLOW_KINDS as readonly string[]).includes(name);
}

/**
 * What the harness wrote, or null where it wrote nothing.
 *
 * `localStorage` and not `AsyncStorage`, because this is answered while the
 * first state is being built and an asynchronous read would draw the first
 * screen for a frame first.
 */
function flagRead(): string | null {
  try {
    return globalThis.localStorage.getItem(HARNESS_ONBOARDING_KEY);
  } catch {
    return null;
  }
}

/** Which question of step three a flag names, which is the first unless it says. */
function questionIn(parts: readonly string[]): number {
  const asked = parts.length === FLAG_PARTS_WITH_QUESTION ? Number(parts[1]) : 0;
  return Number.isNaN(asked) ? 0 : asked;
}

/** Which flow a flag names, and the rest of it. */
interface FlaggedFlow {
  readonly kind: FlowKind | null;
  readonly screen: string;
}

/**
 * The flow half of a flag and the screen half, split.
 *
 * @param flag - Whatever the harness wrote.
 * @returns The flow it named, or null, and the screen part.
 */
function flowIn(flag: string): FlaggedFlow {
  const parts = flag.split(FLAG_FLOW_SEPARATOR);
  const [named, rest] = parts;
  if (parts.length !== FLAG_PARTS_WITH_FLOW || !isFlowKind(named) || rest === undefined) {
    return { kind: null, screen: flag };
  }
  return { kind: named, screen: rest };
}

/** Which flow and which screen the harness asked for. */
interface Asked {
  readonly kind: FlowKind;
  readonly state: OnboardingState;
}

/**
 * Which screen of step three asks whether anything is already growing in it.
 *
 * Derived rather than written, because the number moves the day a question is
 * added or a container kind stops being asked one of the size questions, and a
 * number written here would quietly photograph the wrong screen instead of
 * failing.
 */
const GROWING_QUESTION_AT = questionsFor(
  ANSWERED.exposure ?? 'outdoor',
  ANSWERED.containerKind,
).findIndex((one) => one.id === 'alreadyGrowing');

/**
 * Which screen an overlay is drawn over, or null where the route is not one.
 *
 * Two of the routes are drawn over a screen rather than being one of their own,
 * which is what `onboarding-screen.tsx` reads `plantsOpen` and `growingOpen`
 * for: the escape route stands over the shortlist it was opened from, and the
 * list of what is already in the bed stands over question six.
 *
 * @param route - The screen the harness asked for.
 * @returns The screen it stands over, or null.
 */
function overlaidOn(route: OnboardingRoute): OnboardingRoute | null {
  if (route === OVERLAY_ROUTE) return 'Shortlist';
  return route === GROWING_ROUTE ? 'Question' : null;
}

/**
 * Which question of step three the flow is standing on.
 *
 * @param route - The screen the harness asked for.
 * @param question - What the flag named, where it named one.
 * @returns The index into the questions this bed is asked.
 */
function questionUnder(route: OnboardingRoute, question: number): number {
  return route === GROWING_ROUTE ? GROWING_QUESTION_AT : question;
}

/**
 * The answers the flow is holding when it opens on that screen.
 *
 * The list of what is already growing is behind one answer, so a flow standing
 * on it has given that answer. Nothing is named on it yet, which is the state a
 * gardener meets it in.
 *
 * @param route - The screen the harness asked for.
 * @returns The answers.
 */
function answersOn(route: OnboardingRoute): OnboardingAnswers {
  return route === GROWING_ROUTE ? { ...SEEDED_ANSWERS, alreadyGrowing: 'yes' } : SEEDED_ANSWERS;
}

/**
 * The flow, standing on one named screen with everything before it answered.
 *
 * @param options - Whatever the screen asked the real hook for.
 * @param kind - Which flow to walk.
 * @param route - The screen to stand on.
 * @param question - Which question of step three, where the screen is one.
 * @returns The state.
 */
function standingOn(
  options: FlowOptions,
  kind: FlowKind,
  route: OnboardingRoute,
  question: number,
): OnboardingState {
  return {
    ...startFor(kind, options.carried),
    cursor: { route: overlaidOn(route) ?? route, question: questionUnder(route, question) },
    answers: answersOn(route),
    plantsOpen: route === OVERLAY_ROUTE,
    growingOpen: route === GROWING_ROUTE,
  };
}

/**
 * The screen the harness asked for, or null where it asked for none.
 *
 * @param options - Whatever the screen asked the real hook for.
 * @returns The flow and the state to open it on, or null.
 */
function askedFor(options: FlowOptions): Asked | null {
  const flag = flagRead();
  if (flag === null) return null;
  const { kind, screen } = flowIn(flag);
  const parts = screen.split(FLAG_SEPARATOR);
  const [name] = parts;
  if (!isRoute(name)) return null;
  const asked = kind ?? options.kind;
  return { kind: asked, state: standingOn(options, asked, name, questionIn(parts)) };
}

/**
 * The flow, opened where the harness asked for.
 *
 * **The flag can name the flow as well as the screen**, because the same route
 * drawn under setting up and under adding a space differs in its step count and
 * in one line of prose, and both are surfaces a reviewer has to be able to see.
 * Only the screen that pushes the second flow can reach it in the product, and
 * that screen is behind a garden the browser has not got. A flag that names no
 * flow takes whichever one the calling screen asked for.
 *
 * @param options - Whatever the screen asked the real hook for.
 * @returns The real handle.
 */
export function useOnboarding(options: FlowOptions): OnboardingHandle {
  const asked = askedFor(options);
  return useRealOnboarding(
    asked === null ? options : { ...options, kind: asked.kind, start: asked.state },
  );
}

export type { OnboardingHandle };
