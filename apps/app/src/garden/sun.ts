import type { GardenSpace, ShadeLevel } from '@trellis/domain';

import {
  shadeLevelFrom,
  sunHoursAnswerFor,
  sunHoursFrom,
  type AboveAnswer,
  type BesideAnswer,
  type SunHoursAnswer,
} from '../onboarding/answers';
import { questionsFor, type Question } from '../onboarding/questions';

import type { Ask } from './ask';
import { THINGS_GROW_AND_FENCES_GO_UP } from './copy';

export type SunQuestion = 'sunHours' | 'beside' | 'above';

const SUN_QUESTIONS: readonly SunQuestion[] = ['sunHours', 'beside', 'above'];

export interface SunScreen extends Ask {
  readonly ask: SunQuestion;
}

export interface SunRun {
  readonly hours?: SunHoursAnswer;
  readonly beside?: BesideAnswer;
  readonly above?: AboveAnswer;
}

export interface SunAnswer {
  readonly hours: number | undefined;
  readonly shade: ShadeLevel;
}

function sunQuestionsFor(space: GardenSpace): readonly SunQuestion[] {
  const asked = questionsAsked(space);
  return SUN_QUESTIONS.filter((ask) => asked.some((question) => question.id === ask));
}

function questionsAsked(space: GardenSpace): readonly Question[] {
  const kind = space.containers[0]?.kind;
  return kind === undefined ? [] : questionsFor(space.exposure, kind);
}

function questionAsked(space: GardenSpace, ask: SunQuestion): Question | undefined {
  return questionsAsked(space).find((question) => question.id === ask);
}

function standingOn(space: GardenSpace, ask: SunQuestion): string | null {
  return ask === 'sunHours' ? sunHoursAnswerFor(space.sun_hours_estimate) : null;
}

export function sunScreen(space: GardenSpace, ask: SunQuestion): SunScreen | null {
  if (!sunQuestionsFor(space).includes(ask)) return null;
  const question = questionAsked(space, ask);
  if (question?.answered.kind !== 'choice') return null;
  return {
    ask,
    title: question.title,
    body: question.body,
    answered: {
      kind: 'list',
      options: question.answered.options,
      standing: standingOn(space, ask),
    },
    note: THINGS_GROW_AND_FENCES_GO_UP,
  };
}

export function sunQuestionAfter(space: GardenSpace, ask: SunQuestion): SunQuestion | null {
  const asked = sunQuestionsFor(space);
  return asked[asked.indexOf(ask) + 1] ?? null;
}

const RUN_AFTER: Readonly<Record<SunQuestion, (run: SunRun, value: string) => SunRun>> = {
  sunHours: (run, value) => ({ ...run, hours: value as SunHoursAnswer }),
  beside: (run, value) => ({ ...run, beside: value as BesideAnswer }),
  above: (run, value) => ({ ...run, above: value as AboveAnswer }),
};

export function sunRunAfter(run: SunRun, ask: SunQuestion, value: string): SunRun {
  return RUN_AFTER[ask](run, value);
}

export function sunAnswer(run: SunRun): SunAnswer | null {
  const { hours, beside } = run;
  if (hours === undefined || beside === undefined) return null;
  return { hours: sunHoursFrom(hours), shade: shadeLevelFrom(beside, run.above ?? null) };
}
