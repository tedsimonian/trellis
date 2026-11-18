import type { CalendarDay, Task, TaskCandidate, UnitPreferences } from '@trellis/domain';
import {
  BRING_IN_TEMPLATE,
  familyOf,
  isFrostCheck,
  isAStageQuestion,
  isStageAssumption,
  isStageExit,
  sowAgainOffered,
  stageAssumedBy,
  stageLookedAtBy,
  templateIdOf,
} from '@trellis/task-engine';

import type { Answer } from '../model/job-answer';

import {
  ASSUMPTION_LABELS,
  BROUGHT_IN,
  CONFIRMATION_LABELS,
  COVERED,
  EXIT_ANSWERS,
  FROST_CHECK,
  OBSERVATION_LABELS,
} from './copy';
import { drawn } from '../model/drawn';
import { plantSubjectOf } from './moving';
import type { TaskOnTheDay } from './task-on-the-day';
import { candidatesById, type Season } from '../model/season';

export interface ConfirmationDegree {
  readonly label: string;
  readonly settles: Extract<Answer, 'done' | 'declined' | 'not-yet'>;
  readonly covered?: true;
  readonly exit?: StageExitAnswer;
}

export type StageExitAnswer = 'sow-again' | 'failed';

const SOW_AGAIN_DEGREE: ConfirmationDegree = {
  label: EXIT_ANSWERS.sowAgain,
  settles: 'not-yet',
  exit: 'sow-again',
};

const EXIT_DEGREES: readonly ConfirmationDegree[] = [
  { label: EXIT_ANSWERS.failed, settles: 'declined', exit: 'failed' },
];

function exitDegreesOf(offersSowAgain: boolean): readonly ConfirmationDegree[] {
  return offersSowAgain ? [SOW_AGAIN_DEGREE, ...EXIT_DEGREES] : EXIT_DEGREES;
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
  const about = stageLookedAtBy(task.template_id) ?? stageAssumedBy(task.template_id);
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

function plantDegreesOf(task: Task, offersSowAgain: boolean): readonly ConfirmationDegree[] {
  if (isStageExit(task.template_id)) return exitDegreesOf(offersSowAgain);
  if (isStageAssumption(task.template_id)) return assumptionDegreesOf(task.template_id);
  return isFrostCheck(task.template_id) ? FROST_CHECK_DEGREES : OBSERVATION_DEGREES;
}

function jobDegreesOf(subject: TaskCandidate | undefined): readonly ConfirmationDegree[] {
  return subject?.template_id === BRING_IN_TEMPLATE ? BRING_IN_DEGREES : DEGREES;
}

function plantConfirmation(task: Task, season: Season, today: CalendarDay): Confirmation {
  const offersSowAgain = offersToSowAgain(task, season, today);
  return {
    asks: 'plant',
    question: task,
    subject: task,
    degrees: plantDegreesOf(task, offersSowAgain),
    offersSowAgain,
  };
}

export function confirmationOf({
  task,
  season,
  units,
  today,
}: Omit<TaskOnTheDay, 'at'>): Confirmation | null {
  const asks = questionAbout(task);
  if (asks === null) return null;
  if (asks === 'plant') return plantConfirmation(task, season, today);
  return jobConfirmation(task, season, units);
}

function jobConfirmation(task: Task, season: Season, units: UnitPreferences): Confirmation {
  const subjectId = task.subject_task_id;
  const candidate = subjectId === null ? undefined : candidatesById(season).get(subjectId);
  return {
    asks: 'job',
    question: task,
    subject: candidate === undefined ? null : drawn(candidate, candidate.window_start, units),
    degrees: jobDegreesOf(candidate),
    offersSowAgain: false,
  };
}
