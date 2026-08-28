import type { OnboardingAnswers } from './answers';
import { questionsFor } from './questions';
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
   * the six that describe a space, and how many of them there are depends on
   * where the gardener said they would grow. `Route` asks how one picked crop is
   * started, once per crop the product could plan more than one route for, so
   * how many there are depends on what was ticked. Nought everywhere else.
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
 * The screens from the read-back onward, which no answer branches.
 *
 * Taken from the flow's own line rather than listed again, so adding a step to
 * `steps.ts` moves the way forward with it.
 */
function tailOf(kind: FlowKind): readonly OnboardingRoute[] {
  const line = lineOf(kind);
  return line.slice(line.indexOf('ReadBack'));
}

/** How many question screens there are, given what the gardener has said. */
function questionCount(answers: OnboardingAnswers): number {
  if (answers.exposure === null) return 0;
  return questionsFor(answers.exposure, answers.containerKind).length;
}

/** The screen the flow opens on after `Grow`, which a greenhouse takes a detour to. */
function afterGrow(answers: OnboardingAnswers): Cursor {
  return answers.exposure === 'greenhouse'
    ? { route: 'Greenhouse', question: 0 }
    : { route: 'Question', question: 0 };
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
    case 'Fixed':
      // The preface leads to the flow's own first question, which is where the
      // gardener lives on the first flow and where they will grow on the second.
      return kind === 'another-space'
        ? { route: 'Grow', question: 0 }
        : { route: 'Live', question: 0 };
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
      return { route: 'Question', question: 0 };
    case 'Question':
      return cursor.question + 1 < questionCount(answers)
        ? { route: 'Question', question: cursor.question + 1 }
        : { route: 'ReadBack', question: 0 };
    default:
      return afterTail(cursor, answers, kind);
  }
}

/**
 * The screen after one of the ones the questions lead to.
 *
 * Everything past the read-back is a straight walk along the line, with one
 * repeat on it: `Route` is drawn once per crop the gardener still gets a say in.
 * A garden whose every pick has one route skips it whole, which is the common
 * case for a bed of radishes and lettuce.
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
    // Null on both flows, and the screen above turns it into two different
    // things. On setting up nothing sits behind it, so no back control is drawn
    // at all; on adding a bed it is the way out of the flow, which is the job
    // the first question used to hold and which moves with the position.
    case 'Fixed':
      return null;
    case 'Live':
      return { route: 'Fixed', question: 0 };
    case 'Town':
      return { route: 'Live', question: 0 };
    case 'Found':
      return answers.place?.location.source === 'manual'
        ? TOWN_CURSOR
        : { route: 'Live', question: 0 };
    case 'Grow':
      return kind === 'another-space'
        ? { route: 'Fixed', question: 0 }
        : { route: 'Found', question: 0 };
    case 'Greenhouse':
      return { route: 'Grow', question: 0 };
    case 'Question':
      return cursor.question > 0
        ? { route: 'Question', question: cursor.question - 1 }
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

/** The screen behind one of the ones that follow the questions. */
function beforeTail(cursor: Cursor, answers: OnboardingAnswers, kind: FlowKind): Cursor | null {
  if (cursor.route === 'ReadBack') {
    return { route: 'Question', question: Math.max(0, questionCount(answers) - 1) };
  }
  if (cursor.route === 'Route') return backThroughRoutes(cursor);
  const back = alongTail(cursor.route, kind, -1);
  return back?.route === 'Route' ? lastRouteAsked(answers, kind) : back;
}

/**
 * The screen behind one of the route questions.
 *
 * The crop before it, or the shortlist behind the first of them, which is the
 * same shape the space questions already take.
 *
 * @param cursor - Where the gardener is.
 * @returns The screen behind it.
 */
function backThroughRoutes(cursor: Cursor): Cursor {
  return cursor.question > 0
    ? { route: 'Route', question: cursor.question - 1 }
    : { route: 'Shortlist', question: 0 };
}

/**
 * The last of the route questions, or straight past them where there are none.
 *
 * Stepping back onto a repeated screen lands on its last question rather than
 * its first, which is what `beforeTail` already does for the read-back.
 *
 * @param answers - Everything said so far.
 * @param kind - Which flow.
 * @returns The screen, or null where the line has nothing behind it.
 */
function lastRouteAsked(answers: OnboardingAnswers, kind: FlowKind): Cursor | null {
  const asked = routesToAsk(answers.routes).length;
  return asked > 0 ? { route: 'Route', question: asked - 1 } : alongTail('Route', kind, -1);
}
