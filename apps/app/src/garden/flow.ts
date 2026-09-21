import type { OnboardingAnswers } from '../model/answers';
import { onboardingQuestionsFor, questionAt } from './questions';
import { routesToAsk } from './route';
import { lineOf, type FlowKind, type OnboardingRoute } from '../model/steps';

export interface Cursor {
  readonly route: OnboardingRoute;
  readonly question: number;
}

export const TOWN_CURSOR: Cursor = { route: 'Town', question: 0 };

const FOUND_CURSOR: Cursor = { route: 'Found', question: 0 };

const QUESTIONS_ROUTE: OnboardingRoute = 'Question';

const REPEATS: readonly OnboardingRoute[] = [QUESTIONS_ROUTE, 'Route'];

export function firstCursor(kind: FlowKind): Cursor {
  const [first] = lineOf(kind);
  if (first === undefined) throw new Error(`The ${kind} flow has no screens.`);
  return { route: first, question: 0 };
}

function tailOf(kind: FlowKind): readonly OnboardingRoute[] {
  const line = lineOf(kind);
  return line.slice(line.indexOf(QUESTIONS_ROUTE));
}

function questionCount(answers: OnboardingAnswers): number {
  if (answers.exposure === null) return 0;
  return onboardingQuestionsFor(answers.exposure, answers.containerKind).length;
}

function afterGrow(answers: OnboardingAnswers): Cursor {
  return answers.exposure === 'greenhouse'
    ? { route: 'Greenhouse', question: 0 }
    : { route: QUESTIONS_ROUTE, question: 0 };
}

export function nextAfter(
  cursor: Cursor,
  answers: OnboardingAnswers,
  kind: FlowKind,
): Cursor | null {
  switch (cursor.route) {
    case 'Live':
    case 'Town':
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

function afterTail(cursor: Cursor, answers: OnboardingAnswers, kind: FlowKind): Cursor | null {
  const asked = routesToAsk(answers.routes).length;
  if (cursor.route === 'Route') return alongRoutes(cursor.question + 1, asked, kind);
  const next = alongTail(cursor.route, kind, 1);
  return next?.route === 'Route' ? alongRoutes(0, asked, kind) : next;
}

function alongRoutes(at: number, asked: number, kind: FlowKind): Cursor | null {
  return at < asked ? { route: 'Route', question: at } : alongTail('Route', kind, 1);
}

function alongTail(route: OnboardingRoute, kind: FlowKind, by: number): Cursor | null {
  const tail = tailOf(kind);
  const at = tail.indexOf(route);
  const found = at < 0 ? undefined : tail[at + by];
  return found === undefined ? null : { route: found, question: 0 };
}

type Back = (cursor: Cursor, answers: OnboardingAnswers, kind: FlowKind) => Cursor | null;

const BACK: Readonly<Partial<Record<OnboardingRoute, Back>>> = {
  Live: () => null,
  Town: () => ({ route: 'Live', question: 0 }),
  Found: () => TOWN_CURSOR,
  Grow: (_cursor, _answers, kind) =>
    kind === 'another-space' ? null : { route: 'Found', question: 0 },
  Greenhouse: () => ({ route: 'Grow', question: 0 }),
  Question: (cursor, answers) =>
    cursor.question > 0
      ? { route: QUESTIONS_ROUTE, question: cursor.question - 1 }
      : afterGrowBack(answers),
};

export function backFrom(
  cursor: Cursor,
  answers: OnboardingAnswers,
  kind: FlowKind,
): Cursor | null {
  return (BACK[cursor.route] ?? beforeTail)(cursor, answers, kind);
}

function afterGrowBack(answers: OnboardingAnswers): Cursor {
  return answers.exposure === 'greenhouse'
    ? { route: 'Greenhouse', question: 0 }
    : { route: 'Grow', question: 0 };
}

function beforeTail(cursor: Cursor, answers: OnboardingAnswers, kind: FlowKind): Cursor | null {
  if (cursor.route === 'Route') return backThroughRoutes(cursor);
  const back = alongTail(cursor.route, kind, -1);
  if (back === null) return null;
  return REPEATS.includes(back.route) ? backOnto(back.route, answers, kind) : back;
}

function askedOn(route: OnboardingRoute, answers: OnboardingAnswers): number {
  return route === 'Route' ? routesToAsk(answers.routes).length : questionCount(answers);
}

function backOnto(
  route: OnboardingRoute,
  answers: OnboardingAnswers,
  kind: FlowKind,
): Cursor | null {
  const asked = askedOn(route, answers);
  return asked > 0 ? { route, question: asked - 1 } : alongTail(route, kind, -1);
}

function backThroughRoutes(cursor: Cursor): Cursor {
  return cursor.question > 0
    ? { route: 'Route', question: cursor.question - 1 }
    : { route: 'Shortlist', question: 0 };
}

type Answered = (answers: OnboardingAnswers, at: number) => boolean;

const ANSWERED: Readonly<Record<OnboardingRoute, Answered>> = {
  Live: (answers) => answers.place !== null,
  Town: (answers) => answers.place !== null,
  Found: (answers) => answers.place !== null,
  Grow: (answers) => answers.exposure !== null,
  Greenhouse: (answers) => answers.greenhouseStructure !== null,
  Question: questionAnswered,
  Time: () => true,
  Sun: (answers) => answers.sunHours !== null,
  Plants: () => true,
  Shortlist: () => true,
  Route: () => true,
  Name: () => true,
};

function questionAnswered(answers: OnboardingAnswers, at: number): boolean {
  const question = questionAt(answers, at);
  if (question === null) return false;
  const given = answers[question.id];
  if (question.answered.kind === 'choice') {
    return question.answered.options.some((option) => option.value === given);
  }
  return question.answered.kind === 'count' || given !== null;
}

export function answeredAt(cursor: Cursor, answers: OnboardingAnswers): boolean {
  return ANSWERED[cursor.route](answers, cursor.question);
}
