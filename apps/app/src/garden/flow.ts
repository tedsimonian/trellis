import type { OnboardingAnswers } from '../model/answers';
import { onboardingQuestionsFor, questionAt } from './questions';
import { routesToAsk } from './route';
import { lineOf, type FlowKind, type OnboardingRoute } from '../model/steps';

export interface Cursor {
  readonly route: OnboardingRoute;
  readonly question: number;
}

export const TOWN_CURSOR: Cursor = { route: 'Town', question: 0 };

const CATALOGUE_ROUTE: OnboardingRoute = 'Plants';

export const CATALOGUE_CURSOR: Cursor = { route: CATALOGUE_ROUTE, question: 0 };

const LIVE_CURSOR: Cursor = { route: 'Live', question: 0 };

const FOUND_CURSOR: Cursor = { route: 'Found', question: 0 };

const SHORTLIST_CURSOR: Cursor = { route: 'Shortlist', question: 0 };

export function firstCursor(kind: FlowKind): Cursor {
  const [first] = lineOf(kind);
  if (first === undefined) throw new Error(`The ${kind} flow has no screens.`);
  return { route: first, question: 0 };
}

function questionCount(answers: OnboardingAnswers): number {
  if (answers.exposure === null) return 0;
  return onboardingQuestionsFor(answers.exposure, answers.containerKind).length;
}

type Screens = (answers: OnboardingAnswers) => number;

const SCREENS: Readonly<Partial<Record<OnboardingRoute, Screens>>> = {
  Question: questionCount,
  Route: (answers) => routesToAsk(answers.routes).length,
  Greenhouse: (answers) => (answers.exposure === 'greenhouse' ? 1 : 0),
  Plants: () => 0,
};

function screensInLine(route: OnboardingRoute, answers: OnboardingAnswers): number {
  return SCREENS[route]?.(answers) ?? 1;
}

function walked(from: OnboardingRoute, kind: FlowKind, by: 1 | -1): readonly OnboardingRoute[] {
  const line = lineOf(kind);
  const at = Math.max(line.indexOf(from), 0);
  return by === 1 ? line.slice(at + 1) : line.slice(0, at).reverse();
}

function along(
  from: OnboardingRoute,
  answers: OnboardingAnswers,
  kind: FlowKind,
  by: 1 | -1,
): Cursor | null {
  const route = walked(from, kind, by).find((one) => screensInLine(one, answers) > 0);
  if (route === undefined) return null;
  return { route, question: by === 1 ? 0 : screensInLine(route, answers) - 1 };
}

const ASKING_THE_PLACE: readonly OnboardingRoute[] = ['Live', 'Town'];

function afterThePlace(answers: OnboardingAnswers): Cursor {
  return answers.place === null ? TOWN_CURSOR : FOUND_CURSOR;
}

export function nextAfter(
  cursor: Cursor,
  answers: OnboardingAnswers,
  kind: FlowKind,
): Cursor | null {
  const { route, question } = cursor;
  if (ASKING_THE_PLACE.includes(route)) return afterThePlace(answers);
  if (route === CATALOGUE_ROUTE) return SHORTLIST_CURSOR;
  const next = question + 1;
  return next < screensInLine(route, answers)
    ? { route, question: next }
    : along(route, answers, kind, 1);
}

const BACK: Readonly<Partial<Record<OnboardingRoute, (kind: FlowKind) => Cursor | null>>> = {
  Live: () => null,
  Town: () => LIVE_CURSOR,
  Found: () => TOWN_CURSOR,
  Grow: (kind) => (kind === 'another-space' ? null : FOUND_CURSOR),
  Plants: () => SHORTLIST_CURSOR,
};

export function backFrom(
  cursor: Cursor,
  answers: OnboardingAnswers,
  kind: FlowKind,
): Cursor | null {
  const fixed = BACK[cursor.route];
  if (fixed !== undefined) return fixed(kind);
  if (cursor.question > 0) return { route: cursor.route, question: cursor.question - 1 };
  return along(cursor.route, answers, kind, -1);
}

type Answered = (answers: OnboardingAnswers, at: number, kind: FlowKind) => boolean;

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
  Shortlist: (answers, _at, kind) => kind === 'another-space' || answers.picks.length > 0,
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

export function answeredAt(cursor: Cursor, answers: OnboardingAnswers, kind: FlowKind): boolean {
  return ANSWERED[cursor.route](answers, cursor.question, kind);
}
