import type { Task, UnitPreferences } from '@trellis/domain';
import { isStageObservation } from '@trellis/task-engine';

import type { Answer } from '../record/answers';

import { familyOrNone } from './catalogue';
import { CONFIRMATION_LABELS, OBSERVATION_LABELS } from './copy';
import { drawn } from './drawn';
import { candidatesById, type Season } from './season';

export interface ConfirmationDegree {
  readonly label: string;
  readonly settles: Extract<Answer, 'done' | 'declined' | 'not-yet'>;
}

const DEGREES: readonly ConfirmationDegree[] = [
  { label: CONFIRMATION_LABELS.did, settles: 'done' },
  { label: CONFIRMATION_LABELS.didNot, settles: 'declined' },
];

const OBSERVATION_DEGREES: readonly ConfirmationDegree[] = [
  { label: OBSERVATION_LABELS.seen, settles: 'done' },
  { label: OBSERVATION_LABELS.notYet, settles: 'not-yet' },
];

export type QuestionAbout = 'job' | 'plant';

export interface Confirmation {
  readonly asks: QuestionAbout;
  readonly question: Task;
  readonly subject: Task | null;
  readonly degrees: readonly ConfirmationDegree[];
}

export function questionAbout(task: Task): QuestionAbout | null {
  if (familyOrNone(task.template_id) !== 'observe.confirm') return null;
  return isStageObservation(task.template_id) ? 'plant' : 'job';
}

export function isConfirmation(task: Task): boolean {
  return questionAbout(task) !== null;
}

const NO_DEGREES: readonly ConfirmationDegree[] = [];

export function degreesOnTheCard(question: Confirmation | null): readonly ConfirmationDegree[] {
  return question?.asks === 'job' ? question.degrees : NO_DEGREES;
}

export function degreesInTheFoot(question: Confirmation | null): readonly ConfirmationDegree[] {
  return question?.asks === 'plant' ? question.degrees : NO_DEGREES;
}

export function confirmationOf(
  task: Task,
  season: Season,
  units: UnitPreferences,
): Confirmation | null {
  const asks = questionAbout(task);
  if (asks === null) return null;
  if (asks === 'plant') {
    return { asks, question: task, subject: task, degrees: OBSERVATION_DEGREES };
  }
  const subjectId = task.subject_task_id;
  const candidate = subjectId === null ? undefined : candidatesById(season).get(subjectId);
  return {
    asks,
    question: task,
    subject: candidate === undefined ? null : drawn(candidate, candidate.window_start, units),
    degrees: DEGREES,
  };
}
