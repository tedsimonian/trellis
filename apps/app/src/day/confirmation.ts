import type { CalendarDay, Task, TaskCandidate, UnitPreferences } from '@trellis/domain';
import {
  BRING_IN_TEMPLATE,
  familyOf,
  isFrostCheck,
  isAStageQuestion,
  isStageAssumption,
  sowAgainOffered,
  stageAssumedBy,
  stageObservedBy,
  templateIdOf,
} from '@trellis/task-engine';

import type { Answer } from '../model/job-answer';

import {
  ASSUMPTION_LABELS,
  BROUGHT_IN,
  CONFIRMATION_LABELS,
  COVERED,
  FROST_CHECK,
  OBSERVATION_LABELS,
} from './copy';
import { drawn } from '../model/drawn';
import { plantSubjectOf } from './moving';
import { candidatesById, type Season } from '../model/season';

export interface ConfirmationDegree {
  readonly label: string;
  readonly settles: Extract<Answer, 'done' | 'declined' | 'not-yet'>;
  readonly covered?: true;
}

const FROST_CHECK_DEGREES: readonly ConfirmationDegree[] = [
  { label: FROST_CHECK.yes, settles: 'done' },
  { label: FROST_CHECK.no, settles: 'declined' },
];

const DEGREES: readonly ConfirmationDegree[] = [
  { label: CONFIRMATION_LABELS.did, settles: 'done' },
  { label: CONFIRMATION_LABELS.didNot, settles: 'declined' },
];

const BRING_IN_DEGREES: readonly ConfirmationDegree[] = [
  { label: BROUGHT_IN, settles: 'done' },
  { label: COVERED, settles: 'done', covered: true },
  { label: CONFIRMATION_LABELS.didNot, settles: 'declined' },
];

const OBSERVATION_DEGREES: readonly ConfirmationDegree[] = [
  { label: OBSERVATION_LABELS.seen, settles: 'done' },
  { label: OBSERVATION_LABELS.notYet, settles: 'not-yet' },
];

function assumptionDegreesOf(templateId: string): readonly ConfirmationDegree[] {
  const label =
    stageAssumedBy(templateId) === 'germinated'
      ? ASSUMPTION_LABELS.notUpYet
      : ASSUMPTION_LABELS.notYet;
  return [{ label, settles: 'not-yet' }];
}

export type QuestionAbout = 'job' | 'plant';

export interface Confirmation {
  readonly asks: QuestionAbout;
  readonly question: Task;
  readonly subject: Task | null;
  readonly degrees: readonly ConfirmationDegree[];
  readonly offersSowAgain: boolean;
}

export function questionAbout(task: Task): QuestionAbout | null {
  if (familyOf(templateIdOf(task)) !== 'observe.confirm') return null;
  const aboutThePlant = isAStageQuestion(task.template_id) || isFrostCheck(task.template_id);
  return aboutThePlant ? 'plant' : 'job';
}

export function isConfirmation(task: Task): boolean {
  return questionAbout(task) !== null;
}

function offersToSowAgain(task: Task, season: Season, today: CalendarDay): boolean {
  const about = stageObservedBy(task.template_id) ?? stageAssumedBy(task.template_id);
  if (about !== 'germinated') return false;
  const subject = plantSubjectOf(task, season);
  if (subject === null) return false;
  return sowAgainOffered({
    crop: subject.crop,
    planting: subject.planting,
    climate: season.climate,
    place: subject.space,
    containers: subject.space.containers,
    on: today,
  });
}

function plantDegreesOf(task: Task): readonly ConfirmationDegree[] {
  if (isStageAssumption(task.template_id)) return assumptionDegreesOf(task.template_id);
  return isFrostCheck(task.template_id) ? FROST_CHECK_DEGREES : OBSERVATION_DEGREES;
}

function jobDegreesOf(subject: TaskCandidate | undefined): readonly ConfirmationDegree[] {
  return subject?.template_id === BRING_IN_TEMPLATE ? BRING_IN_DEGREES : DEGREES;
}

export function confirmationOf(
  task: Task,
  season: Season,
  units: UnitPreferences,
  today: CalendarDay,
): Confirmation | null {
  const asks = questionAbout(task);
  if (asks === null) return null;
  if (asks === 'plant') {
    return {
      asks,
      question: task,
      subject: task,
      degrees: plantDegreesOf(task),
      offersSowAgain: offersToSowAgain(task, season, today),
    };
  }
  const subjectId = task.subject_task_id;
  const candidate = subjectId === null ? undefined : candidatesById(season).get(subjectId);
  return {
    asks,
    question: task,
    subject: candidate === undefined ? null : drawn(candidate, candidate.window_start, units),
    degrees: jobDegreesOf(candidate),
    offersSowAgain: false,
  };
}
