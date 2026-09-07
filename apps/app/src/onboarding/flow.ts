import type { OnboardingAnswers } from './answers';
import { onboardingQuestionsFor } from './questions';
import { routesToAsk } from './route';
import { lineOf, type FlowKind, type OnboardingRoute } from './steps';

/**
 * Which screen comes next, and which one the way back leads to.
 *
 * Each flow is a line with two branches on it, and both branches are decided by
 * an answer rather than by where the gardener came from: whether they gave a
 * location or typed a town, and whether they said greenhouse. So the order is a
 * function of the answers rather than a stack of visited screens, which is what
 * makes back land on the screen that asked the last question rather than on the
 * screen that happened to be shown.
 *
 * `scenario-onboarding.html` requires that: "a stack, so back always works and
 * Android's own back control works with it". This module is the stack's rule,
 * and `use-onboarding.ts` is the only thing that holds a position in it.
 *
 * The line itself is `steps.ts`, so what the gardener is told they are on and
 * what the way forward does read the same table. Only the two branches live
 * here, because a branch is a fact about an answer rather than about an order.
 */

/** Where the gardener is: which screen, and which question of a repeated one. */
export interface Cursor {
  readonly route: OnboardingRoute;
  /**
   * Which question of a screen that asks several, counting from nought.
   *
   * Two screens repeat and neither repeats for the same reason. `Question` asks
   * what the gardener will plant in, how many, and how big each one is, and how
   * many of those there are depends on the container. `Route` asks how one
   * picked crop is started, once per crop the product could plan more than one
   * route for, so how many there are depends on what was ticked. Nought
   * everywhere else.
   */
  readonly question: number;
}

/**
 * The screen that takes a typed town.
 *
 * Named here rather than written out at each of its three uses, because
 * `flow.ts` is the only module that knows what a route is called and the quiet
 * control on step one has to reach this one by name. See `use-onboarding.ts`.
 */
export const TOWN_CURSOR: Cursor = { route: 'Town', question: 0 };

/** The screen that states what was found, which both ways into step one end on. */
const FOUND_CURSOR: Cursor = { route: 'Found', question: 0 };

/**
 * The screen the tail is anchored on, which is the first of the repeated ones.
 *
 * Everything from here to the end of a flow is a straight walk with two repeats
 * on it, so the tail is taken from that screen rather than from a named point
 * further down. It was the read-back until 5 September 2026, and the read-back
 * was the product showing its working.
 */
const QUESTIONS_ROUTE: OnboardingRoute = 'Question';

/** The screens that ask more than one question, so a step onto one lands inside it. */
const REPEATS: readonly OnboardingRoute[] = [QUESTIONS_ROUTE, 'Route'];

/**
 * The first screen of a flow.
 *
 * @param kind - Which flow.
 * @returns Its opening cursor.
 * @throws {Error} When the flow has no screens at all, which is a defect in
 *         `steps.ts` rather than anything a gardener can reach.
 */
export function firstCursor(kind: FlowKind): Cursor {
  const [first] = lineOf(kind);
  if (first === undefined) throw new Error(`The ${kind} flow has no screens.`);
  return { route: first, question: 0 };
}

/**
 * The screens from the container questions onward, which no answer branches.
 *
 * Taken from the flow's own line rather than listed again, so adding a step to
 * `steps.ts` moves the way forward with it.
 */
function tailOf(kind: FlowKind): readonly OnboardingRoute[] {
  const line = lineOf(kind);
  return line.slice(line.indexOf(QUESTIONS_ROUTE));
}

/** How many question screens there are, given what the gardener has said. */
function questionCount(answers: OnboardingAnswers): number {
  if (answers.exposure === null) return 0;
  return onboardingQuestionsFor(answers.exposure, answers.containerKind).length;
}

/** The screen the flow opens on after `Grow`, which a greenhouse takes a detour to. */
function afterGrow(answers: OnboardingAnswers): Cursor {
  return answers.exposure === 'greenhouse'
    ? { route: 'Greenhouse', question: 0 }
    : { route: QUESTIONS_ROUTE, question: 0 };
}

/**
 * The screen after this one.
 *
 * @param cursor - Where the gardener is.
 * @param answers - Everything said so far, which is what the branches read.
 * @param kind - Which flow.
 * @returns The next screen, or null on the last one.
 */
export function nextAfter(
  cursor: Cursor,
  answers: OnboardingAnswers,
  kind: FlowKind,
): Cursor | null {
  switch (cursor.route) {
    case 'Live':
    case 'Town':
      // Step one has two ways on and the answer decides which, not the screen
      // the gardener is standing on. A place that was found leads to what was
      // found; no place at all leads to the screen that takes a typed town.
      // Sending both straight to `Found` is what made the town route
      // unreachable from anywhere in the product, and left a gardener who
      // refused the location permission on a screen that drew nothing.
      return answers.place === null ? TOWN_CURSOR : FOUND_CURSOR;
    case 'Found':
      return { route: 'Grow', question: 0 };
    case 'Grow':
      return afterGrow(answers);
    case 'Greenhouse':
      return { route: QUESTIONS_ROUTE, question: 0 };
    case 'Question':
      return cursor.question + 1 < questionCount(answers)
        ? { route: QUESTIONS_ROUTE, question: cursor.question + 1 }
        : afterTail(cursor, answers, kind);
    default:
      return afterTail(cursor, answers, kind);
  }
}

/**
 * The screen after one of the ones on the tail.
 *
 * Everything past the container questions is a straight walk along the line,
 * with one repeat on it: `Route` is drawn once per crop the gardener still gets
 * a say in. A garden whose every pick has one route skips it whole, which is the
 * common case for a bed of radishes and lettuce.
 *
 * @param cursor - Where the gardener is.
 * @param answers - Everything said so far.
 * @param kind - Which flow.
 * @returns The next screen, or null on the last one.
 */
function afterTail(cursor: Cursor, answers: OnboardingAnswers, kind: FlowKind): Cursor | null {
  const asked = routesToAsk(answers.routes).length;
  if (cursor.route === 'Route') return alongRoutes(cursor.question + 1, asked, kind);
  const next = alongTail(cursor.route, kind, 1);
  return next?.route === 'Route' ? alongRoutes(0, asked, kind) : next;
}

/**
 * The route question at this index, or whatever follows the last of them.
 *
 * @param at - Which crop, counting from nought.
 * @param asked - How many crops there are to ask about.
 * @param kind - Which flow.
 * @returns The screen, or null where the line ends.
 */
function alongRoutes(at: number, asked: number, kind: FlowKind): Cursor | null {
  return at < asked ? { route: 'Route', question: at } : alongTail('Route', kind, 1);
}

/**
 * A step along the tail, in either direction.
 *
 * @param route - The screen the gardener is on.
 * @param kind - Which flow.
 * @param by - One forward, or minus one back.
 * @returns The screen, or null where the tail ends.
 */
function alongTail(route: OnboardingRoute, kind: FlowKind, by: number): Cursor | null {
  const tail = tailOf(kind);
  const at = tail.indexOf(route);
  const found = at < 0 ? undefined : tail[at + by];
  return found === undefined ? null : { route: found, question: 0 };
}

/**
 * The screen the way back leads to.
 *
 * The location branch is the one place back does not simply reverse the line:
 * a gardener who typed a town goes back to the town rather than to the button
 * they declined, because the town is the answer they gave and the button is one
 * they already said no to.
 *
 * Null at the top of either flow. In the first that is the first screen and
 * Android's own back control has nowhere to go; in the second it is the way out
 * of adding a space at all, which the screen above turns into leaving.
 *
 * @param cursor - Where the gardener is.
 * @param answers - Everything said so far.
 * @param kind - Which flow.
 * @returns The screen behind this one, or null at the top.
 */
export function backFrom(
  cursor: Cursor,
  answers: OnboardingAnswers,
  kind: FlowKind,
): Cursor | null {
  switch (cursor.route) {
    // The head of setting up. Nothing sits behind it, so no back control is
    // drawn at all.
    case 'Live':
      return null;
    case 'Town':
      return { route: 'Live', question: 0 };
    case 'Found':
      return answers.place?.location.source === 'manual'
        ? TOWN_CURSOR
        : { route: 'Live', question: 0 };
    // The head of adding a bed answers null too, and the screen above turns it
    // into the way out of the flow rather than into no control at all.
    case 'Grow':
      return kind === 'another-space' ? null : { route: 'Found', question: 0 };
    case 'Greenhouse':
      return { route: 'Grow', question: 0 };
    case 'Question':
      return cursor.question > 0
        ? { route: QUESTIONS_ROUTE, question: cursor.question - 1 }
        : afterGrowBack(answers);
    default:
      return beforeTail(cursor, answers, kind);
  }
}

/** The screen behind the first question screen, which a greenhouse took a detour to. */
function afterGrowBack(answers: OnboardingAnswers): Cursor {
  return answers.exposure === 'greenhouse'
    ? { route: 'Greenhouse', question: 0 }
    : { route: 'Grow', question: 0 };
}

/**
 * The screen behind one of the ones on the tail.
 *
 * @param cursor - Where the gardener is.
 * @param answers - Everything said so far.
 * @param kind - Which flow.
 * @returns The screen behind it, or null where the tail has nothing behind it.
 */
function beforeTail(cursor: Cursor, answers: OnboardingAnswers, kind: FlowKind): Cursor | null {
  if (cursor.route === 'Route') return backThroughRoutes(cursor);
  const back = alongTail(cursor.route, kind, -1);
  if (back === null) return null;
  return REPEATS.includes(back.route) ? backOnto(back.route, answers, kind) : back;
}

/**
 * How many questions a repeated screen is asking, given what has been said.
 *
 * @param route - Which of the two repeats.
 * @param answers - Everything said so far.
 * @returns The count, which is nought where the screen is skipped whole.
 */
function askedOn(route: OnboardingRoute, answers: OnboardingAnswers): number {
  return route === 'Route' ? routesToAsk(answers.routes).length : questionCount(answers);
}

/**
 * Stepping back onto a repeated screen, which lands on its last question.
 *
 * Its first would put the gardener in front of a question they answered several
 * screens ago, and a screen the flow skips whole has to be stepped straight
 * past rather than landed on with nothing to draw.
 *
 * @param route - Which of the two repeats.
 * @param answers - Everything said so far.
 * @param kind - Which flow.
 * @returns The screen, or whatever is behind it where it asks nothing.
 */
function backOnto(
  route: OnboardingRoute,
  answers: OnboardingAnswers,
  kind: FlowKind,
): Cursor | null {
  const asked = askedOn(route, answers);
  return asked > 0 ? { route, question: asked - 1 } : alongTail(route, kind, -1);
}

/**
 * The screen behind one of the route questions.
 *
 * The crop before it, or the shortlist behind the first of them, which is the
 * same shape the container questions already take.
 *
 * @param cursor - Where the gardener is.
 * @returns The screen behind it.
 */
function backThroughRoutes(cursor: Cursor): Cursor {
  return cursor.question > 0
    ? { route: 'Route', question: cursor.question - 1 }
    : { route: 'Shortlist', question: 0 };
}
