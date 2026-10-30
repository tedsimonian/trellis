import type { ContainerPlan, OnboardingAnswers } from '../model/answers';
import { stepCount } from './onboarding-copy';
import {
  lineOf,
  phasesOf,
  stepOf,
  type FlowKind,
  type OnboardingRoute,
  type StepPhase,
} from '../model/steps';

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

export const INDOOR_LIGHT_ANSWERS = ['window', 'growLight'] as const;

const SCREENS: Readonly<Partial<Record<OnboardingRoute, Screens>>> = {
  Sun: (answers) => (answers.exposure === 'indoor' ? INDOOR_LIGHT_ANSWERS.length : 1),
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

export interface PhaseSegment {
  readonly name: string;
  readonly weight: number;
  readonly fill: number;
}

export interface StepProgress {
  readonly name: string;
  readonly count: string;
  readonly segments: readonly PhaseSegment[];
}

function screensAcross(routes: readonly OnboardingRoute[], answers: OnboardingAnswers): number {
  return routes.reduce((sum, route) => sum + screensInLine(route, answers), 0);
}

function nameOf(phase: StepPhase, answers: OnboardingAnswers): string {
  return answers.exposure === 'indoor' ? (phase.indoorName ?? phase.name) : phase.name;
}

function segmentOf(
  phase: StepPhase,
  at: number,
  here: number,
  cursor: Cursor,
  answers: OnboardingAnswers,
): PhaseSegment {
  const screens = screensAcross(phase.routes, answers);
  const name = nameOf(phase, answers);
  if (at !== here) return { name, weight: screens, fill: at < here ? 1 : 0 };
  const before = screensAcross(phase.routes.slice(0, phase.routes.indexOf(cursor.route)), answers);
  const done =
    screensInLine(cursor.route, answers) === 0 ? Math.max(before - 1, 0) : before + cursor.question;
  const weight = Math.max(screens, done + 1);
  return { name, weight, fill: done / weight };
}

export function stepProgress(
  cursor: Cursor,
  answers: OnboardingAnswers,
  kind: FlowKind,
): StepProgress {
  const phases = phasesOf(kind);
  const here = stepOf(kind, cursor.route) - 1;
  const phase = phases[here];
  if (phase === undefined) throw new Error(`The ${kind} flow has no phase ${String(here)}.`);
  return {
    name: nameOf(phase, answers),
    count: stepCount(here + 1, phases.length),
    segments: phases.map((one, at) => segmentOf(one, at, here, cursor, answers)),
  };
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

function sunAnswered({ answers, question }: Asked): boolean {
  if (answers.exposure !== 'indoor') return answers.sunHours !== null;
  const asked = INDOOR_LIGHT_ANSWERS[question];
  return asked !== undefined && answers[asked] !== null;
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
