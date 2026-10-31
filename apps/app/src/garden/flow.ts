import type { ContainerPlan, OnboardingAnswers } from '../model/answers';
import { stepCount } from './onboarding-copy';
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

export const SHORTLIST_CURSOR: Cursor = { route: 'Shortlist', question: 0 };

export function firstCursor(kind: FlowKind): Cursor {
  const [first] = lineOf(kind);
  if (first === undefined) throw new Error(`The ${kind} flow has no screens.`);
  return { route: first, question: 0 };
}

type Screens = (answers: OnboardingAnswers) => number;

const SCREENS: Readonly<Partial<Record<OnboardingRoute, Screens>>> = {
  Route: (answers) => (answers.routes.length > 0 ? 1 : 0),
  Greenhouse: (answers) => (answers.exposure === 'greenhouse' ? 1 : 0),
  Heated: (answers) => (answers.exposure === 'greenhouse' ? 1 : 0),
  Thermometer: (answers) => (answers.exposure === 'greenhouse' ? 1 : 0),
  Goal: (answers) => (answers.exposure === 'indoor' ? 0 : 1),
  Plants: () => 0,
  Town: () => 0,
};

function screensInLine(route: OnboardingRoute, answers: OnboardingAnswers): number {
  return SCREENS[route]?.(answers) ?? 1;
}

export interface StepProgress {
  readonly name: string | null;
  readonly count: string;
  readonly filled: number;
  readonly total: number;
}

function screensAcross(
  routes: readonly OnboardingRoute[],
  answers: OnboardingAnswers,
  kind: FlowKind,
): number {
  return routes.reduce((sum, route) => sum + screensDrawn(route, answers, kind), 0);
}

function screensDrawn(route: OnboardingRoute, answers: OnboardingAnswers, kind: FlowKind): number {
  if (route === 'Route' && kind === 'first-garden' && answers.picks.length === 0) return 1;
  return screensInLine(route, answers);
}

export function stepProgress(
  cursor: Cursor,
  answers: OnboardingAnswers,
  kind: FlowKind,
): StepProgress {
  const line = lineOf(kind);
  const before = screensAcross(
    line.slice(0, Math.max(line.indexOf(cursor.route), 0)),
    answers,
    kind,
  );
  const total = screensAcross(line, answers, kind);
  const standing =
    screensInLine(cursor.route, answers) === 0 ? before : before + cursor.question + 1;
  const at = Math.min(Math.max(standing, 1), total);
  return { name: null, count: stepCount(at, total), filled: at, total };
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
  Found: () => LIVE_CURSOR,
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

interface Asked {
  readonly answers: OnboardingAnswers;
  readonly kind: FlowKind;
  readonly plans: readonly ContainerPlan[];
  readonly question: number;
}

function sunAnswered({ answers }: Asked): boolean {
  return answers.exposure === 'indoor' ? answers.growLight !== null : answers.sunHours !== null;
}

type Answered = (asked: Asked) => boolean;

const ANSWERED: Readonly<Record<OnboardingRoute, Answered>> = {
  Live: ({ answers }) => answers.place !== null,
  Town: ({ answers }) => answers.place !== null,
  Found: ({ answers }) => answers.place !== null,
  Grow: ({ answers }) => answers.exposure !== null,
  Greenhouse: ({ answers }) => answers.greenhouseStructure !== null,
  Heated: ({ answers }) => answers.greenhouseHeated !== null,
  Thermometer: ({ answers }) => answers.greenhouseThermometer !== null,
  // What a gardener must say about a container before setup can finish: decisions/0033.
  Containers: ({ plans }) => plans.length > 0,
  Time: ({ answers }) => answers.timeInvestment !== null,
  Sun: sunAnswered,
  Plants: () => true,
  Goal: ({ answers }) => answers.purpose !== null,
  Shortlist: ({ answers, kind }) => kind === 'another-space' || answers.picks.length > 0,
  Route: () => true,
  Name: () => true,
};

export function answeredAt(
  cursor: Cursor,
  answers: OnboardingAnswers,
  kind: FlowKind,
  plans: readonly ContainerPlan[],
): boolean {
  return ANSWERED[cursor.route]({ answers, kind, plans, question: cursor.question });
}
