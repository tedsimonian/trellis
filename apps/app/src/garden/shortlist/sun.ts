import type { GardenSpace, ShadeLevel } from '@trellis/domain';

import {
  coveredAnswerFor,
  shadeLevelFrom,
  sunHoursAnswerFor,
  sunHoursFrom,
  type CoveredAnswer,
  type SunHoursAnswer,
} from '../../model/onboarding-answers';
import { COVERED_QUESTION, questionsFor, type Question } from '../questions';

import type { Ask } from '../ask';
import { THINGS_GROW_AND_FENCES_GO_UP } from '../copy';

export type SunQuestion = 'sunHours' | 'covered';

export interface SunRun {
  readonly hours?: SunHoursAnswer;
  readonly covered?: CoveredAnswer;
}

export interface SunAnswer {
  readonly hours: number | undefined;
  readonly shade: ShadeLevel;
}

function sunQuestionsFor(space: GardenSpace): readonly SunQuestion[] {
  return space.exposure === 'outdoor' ? ['sunHours', 'covered'] : ['sunHours'];
}

function questionAsked(space: GardenSpace, ask: SunQuestion): Question | undefined {
  if (ask === 'covered') return COVERED_QUESTION;
  const kind = space.containers[0]?.kind;
  if (kind === undefined) return undefined;
  return questionsFor(space.exposure, kind).find((asked) => asked.id === 'sunHours');
}

function standingOn(space: GardenSpace, ask: SunQuestion): string | null {
  return ask === 'sunHours'
    ? sunHoursAnswerFor(space.sun_hours_estimate)
    : coveredAnswerFor(space.shade_level);
}

export function sunScreenModel(space: GardenSpace, ask: SunQuestion): Ask | null {
  if (!sunQuestionsFor(space).includes(ask)) return null;
  const question = questionAsked(space, ask);
  if (question?.answered.kind !== 'choice') return null;
  return {
    title: question.title,
    body: question.body,
    answered: {
      kind: 'list',
      options: question.answered.options,
      standing: standingOn(space, ask),
    },
    note: ask === 'sunHours' ? THINGS_GROW_AND_FENCES_GO_UP : null,
  };
}

export function sunQuestionAfter(space: GardenSpace, ask: SunQuestion): SunQuestion | null {
  const asked = sunQuestionsFor(space);
  return asked[asked.indexOf(ask) + 1] ?? null;
}

const RUN_AFTER: Readonly<Record<SunQuestion, (run: SunRun, value: string) => SunRun>> = {
  sunHours: (run, value) => ({ ...run, hours: value as SunHoursAnswer }),
  covered: (run, value) => ({ ...run, covered: value as CoveredAnswer }),
};

export function sunRunAfter(run: SunRun, ask: SunQuestion, value: string): SunRun {
  return RUN_AFTER[ask](run, value);
}

export function sunAnswer(space: GardenSpace, run: SunRun): SunAnswer | null {
  const { hours, covered } = run;
  if (hours === undefined) return null;
  if (covered === undefined && sunQuestionsFor(space).includes('covered')) return null;
  return {
    hours: sunHoursFrom(hours),
    shade: covered === undefined ? space.shade_level : shadeLevelFrom(covered),
  };
}
