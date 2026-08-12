import type { OnboardingAnswers } from './answers';
import { questionsFor } from './questions';
import type { OnboardingRoute } from './steps';

/**
 * Which screen comes next, and which one the way back leads to.
 *
 * The flow is a line with two branches on it, and both branches are decided by
 * an answer rather than by where the gardener came from: whether they gave a
 * location or typed a town, and whether they said greenhouse. So the order is a
 * function of the answers rather than a stack of visited screens, which is what
 * makes back land on the screen that asked the last question rather than on the
 * screen that happened to be shown.
 *
 * `scenario-onboarding.html` requires that: "a stack, so back always works and
 * Android's own back control works with it". This module is the stack's rule,
 * and `use-onboarding.ts` is the only thing that holds a position in it.
 */

/** Where the gardener is: which screen, and which of step 3's questions. */
export interface Cursor {
  readonly route: OnboardingRoute;
  /** Which question of step 3, counting from nought. Nought everywhere else. */
  readonly question: number;
}

/** The first screen of the flow. */
export const FIRST: Cursor = { route: 'Live', question: 0 };

/**
 * The screens after step 3, which no answer branches.
 *
 * `Plants` is not here: it is the escape route behind the shortlist rather than
 * a step of the flow, so it is opened and closed rather than walked to.
 */
const AFTER_QUESTIONS: readonly OnboardingRoute[] = [
  'ReadBack',
  'Facing',
  'Purpose',
  'Time',
  'Shortlist',
];

/** How many screens step 3 has, given what the gardener has said. */
function questionCount(answers: OnboardingAnswers): number {
  if (answers.exposure === null) return 0;
  return questionsFor(answers.exposure, answers.containerKind).length;
}

/** The screen the flow opens on after step 2, which a greenhouse takes a detour to. */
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
 * @returns The next screen, or null on the last one.
 */
export function nextAfter(cursor: Cursor, answers: OnboardingAnswers): Cursor | null {
  switch (cursor.route) {
    case 'Live':
    case 'Town':
      return { route: 'Found', question: 0 };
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
      return afterReadBack(cursor.route);
  }
}

/** The screen after one of the five that follow step 3. */
function afterReadBack(route: OnboardingRoute): Cursor | null {
  const at = AFTER_QUESTIONS.indexOf(route);
  const next = at < 0 ? undefined : AFTER_QUESTIONS[at + 1];
  return next === undefined ? null : { route: next, question: 0 };
}

/**
 * The screen the way back leads to.
 *
 * The location branch is the one place back does not simply reverse the line:
 * a gardener who typed a town goes back to the town rather than to the button
 * they declined, because the town is the answer they gave and the button is one
 * they already said no to.
 *
 * @param cursor - Where the gardener is.
 * @param answers - Everything said so far.
 * @returns The screen behind this one, or null on the first.
 */
export function backFrom(cursor: Cursor, answers: OnboardingAnswers): Cursor | null {
  switch (cursor.route) {
    case 'Live':
      return null;
    case 'Town':
      return FIRST;
    case 'Found':
      return answers.place?.location.source === 'manual' ? { route: 'Town', question: 0 } : FIRST;
    case 'Grow':
      return { route: 'Found', question: 0 };
    case 'Greenhouse':
      return { route: 'Grow', question: 0 };
    case 'Question':
      return cursor.question > 0
        ? { route: 'Question', question: cursor.question - 1 }
        : afterGrowBack(answers);
    default:
      return beforeReadBack(cursor.route, answers);
  }
}

/** The screen behind step 3's first question, which a greenhouse took a detour to. */
function afterGrowBack(answers: OnboardingAnswers): Cursor {
  return answers.exposure === 'greenhouse'
    ? { route: 'Greenhouse', question: 0 }
    : { route: 'Grow', question: 0 };
}

/** The screen behind one of the five that follow step 3. */
function beforeReadBack(route: OnboardingRoute, answers: OnboardingAnswers): Cursor | null {
  const at = AFTER_QUESTIONS.indexOf(route);
  if (at < 0) return null;
  if (at === 0) {
    const last = questionCount(answers) - 1;
    return { route: 'Question', question: Math.max(0, last) };
  }
  const previous = AFTER_QUESTIONS[at - 1];
  return previous === undefined ? null : { route: previous, question: 0 };
}
