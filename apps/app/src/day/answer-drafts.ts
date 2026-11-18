import type { CalendarDay, StageKey, Task } from '@trellis/domain';
import { isFrostCheck, isStageAssumption, stageAssumedBy } from '@trellis/task-engine';

import type { AnswerDraft, Completion, CompletionSource } from '../model/answer-log';
import type { Season } from '../model/season';
import type { StageCorrection } from '../store/corrected';
import type { SeasonHandle } from '../store/season';
import type { Ending } from '../store/ended';
import { filedOn, type CompletionDay } from './completion';
import type { Confirmation, ConfirmationDegree, StageExitAnswer } from './confirmation';
import { ASSUMPTION_LABELS, countedDays, EXIT_ANSWERS, FROST_CHECK } from './copy';
import { plantSubjectOf } from './moving';

export type DoneMark = Pick<Completion, 'lastOfIt' | 'everyDay' | 'covered'>;

export const UNMARKED: DoneMark = {};

export const LAST_OF_IT_MARK: DoneMark = { lastOfIt: true };

export const EVERY_DAY_MARK: DoneMark = { everyDay: true };

export const COVERED_MARK: DoneMark = { covered: true };

export interface FiledAnswer {
  readonly drafts: readonly [AnswerDraft, ...AnswerDraft[]];
  readonly afterWrite?: () => void;
  readonly startsAgain?: true;
  readonly saying?: string;
}

export interface AnswerContext {
  readonly today: CalendarDay;
  readonly season: Season;
  readonly seasonStore: Pick<SeasonHandle, 'end' | 'correctStage'>;
}

export interface Completed {
  readonly taskId: string;
  readonly when: CompletionDay;
  readonly mark: DoneMark;
}

const SOURCE_OF: Readonly<Record<CompletionDay['kind'], CompletionSource>> = {
  'just-now': 'just-now',
  yesterday: 'yesterday',
  picked: 'picker',
};

const JUST_NOW: CompletionDay = { kind: 'just-now' };

const YESTERDAY: CompletionDay = { kind: 'yesterday' };

export function completionDraft(
  { taskId, when, mark }: Completed,
  today: CalendarDay,
): AnswerDraft {
  return {
    answer: 'done',
    taskId,
    effectiveOn: filedOn(when, today),
    answeredOn: today,
    source: SOURCE_OF[when.kind],
    ...mark,
  };
}

export function doneTodayDraft(
  taskId: string,
  today: CalendarDay,
  mark: DoneMark = UNMARKED,
): AnswerDraft {
  return completionDraft({ taskId, when: JUST_NOW, mark }, today);
}

export function notDoneDraft(
  answer: Exclude<AnswerDraft['answer'], 'done'>,
  taskId: string,
  today: CalendarDay,
): AnswerDraft {
  return { answer, taskId, answeredOn: today };
}

export function confirmedDrafts(
  confirmation: Confirmation | null,
  today: CalendarDay,
): readonly AnswerDraft[] {
  return confirmation === null ? [] : [doneTodayDraft(confirmation.question.id, today)];
}

export function endingOf(task: Task, ending: Ending['ending'], today: CalendarDay): Ending | null {
  const plantingId = task.planting_id;
  return plantingId === null
    ? null
    : { spaceId: task.garden_space_id, plantingId, ending, on: today };
}

function stageBefore<Stage extends { readonly stage_key: StageKey }>(
  stages: readonly Stage[],
  stageKey: StageKey,
): Stage | undefined {
  const at = stages.findIndex((stage) => stage.stage_key === stageKey);
  return at > 0 ? stages[at - 1] : undefined;
}

function setBackOf(question: Task, season: Season, today: CalendarDay): StageCorrection | null {
  const assumed = stageAssumedBy(question.template_id);
  const subject = plantSubjectOf(question, season);
  if (assumed === null || subject === null) return null;
  const before = stageBefore(subject.crop.stages, assumed);
  if (before === undefined) return null;
  return {
    spaceId: subject.space.id,
    plantingId: subject.planting.id,
    stageKey: before.stage_key,
    on: today,
  };
}

function assumptionAnswer(
  question: Task,
  { today, season, seasonStore }: AnswerContext,
): FiledAnswer {
  const setBack = setBackOf(question, season, today);
  return {
    drafts: [notDoneDraft('not-yet', question.id, today)],
    afterWrite: () => {
      if (setBack !== null) seasonStore.correctStage(setBack, today);
    },
    saying: ASSUMPTION_LABELS.setBack,
  };
}

function diedAnswer(
  question: Task,
  saying: string,
  { today, seasonStore }: AnswerContext,
): FiledAnswer {
  const ending = endingOf(question, 'died', today);
  return {
    drafts: [notDoneDraft('declined', question.id, today)],
    afterWrite: () => {
      if (ending !== null) seasonStore.end(ending, today);
    },
    saying,
  };
}

function sowAgainDraft(question: Task, today: CalendarDay): AnswerDraft {
  const plantingId = question.planting_id;
  return {
    answer: 'not-yet',
    taskId: question.id,
    answeredOn: today,
    ...(plantingId === null ? {} : { sowAgain: { spaceId: question.garden_space_id, plantingId } }),
  };
}

export function sowingAgainAnswer(question: Task, today: CalendarDay): FiledAnswer {
  return { drafts: [sowAgainDraft(question, today)] };
}

export function notSowingAgainAnswer(question: Task, context: AnswerContext): FiledAnswer {
  if (isStageAssumption(question.template_id)) return assumptionAnswer(question, context);
  return { drafts: [notDoneDraft('not-yet', question.id, context.today)] };
}

function exitAnswer(question: Task, exit: StageExitAnswer, context: AnswerContext): FiledAnswer {
  if (exit === 'sow-again') return sowingAgainAnswer(question, context.today);
  return diedAnswer(question, EXIT_ANSWERS.failedSaid, context);
}

function observationDraft(
  question: Task,
  degree: ConfirmationDegree,
  today: CalendarDay,
): AnswerDraft {
  return degree.settles === 'done'
    ? doneTodayDraft(question.id, today)
    : notDoneDraft('not-yet', question.id, today);
}

function observationAnswer(
  question: Task,
  degree: ConfirmationDegree,
  context: AnswerContext,
): FiledAnswer {
  if (isStageAssumption(question.template_id)) return assumptionAnswer(question, context);
  if (!isFrostCheck(question.template_id) || degree.settles !== 'declined') {
    return { drafts: [observationDraft(question, degree, context.today)] };
  }
  return diedAnswer(question, FROST_CHECK.gone, context);
}

export function degreeAnswer(
  question: Task,
  degree: ConfirmationDegree,
  context: AnswerContext,
): FiledAnswer {
  return degree.exit === undefined
    ? observationAnswer(question, degree, context)
    : exitAnswer(question, degree.exit, context);
}

export function keptGoingAnswer(subject: Task, today: CalendarDay): FiledAnswer {
  const missed = subject.slot_values['missed_days'];
  return {
    drafts: [completionDraft({ taskId: subject.id, when: YESTERDAY, mark: EVERY_DAY_MARK }, today)],
    ...(typeof missed === 'number' ? { saying: countedDays(missed) } : {}),
  };
}

export function startAgainAnswer(subject: Task, today: CalendarDay): FiledAnswer {
  return { drafts: [notDoneDraft('declined', subject.id, today)], startsAgain: true };
}

export function alreadyPlantedAnswer(subject: Task, today: CalendarDay): FiledAnswer {
  return { drafts: [doneTodayDraft(subject.id, today, LAST_OF_IT_MARK)] };
}
