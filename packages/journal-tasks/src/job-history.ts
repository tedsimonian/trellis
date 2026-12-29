import { type CalendarDay, lastUsableDate, type TaskCandidate } from '@trellis/domain';
import { familyOf, isTemplateId } from '@trellis/task-engine';

import type { AnswerOutcome, StoredTask } from './stored-garden.js';

export interface GivenAnswer {
  readonly outcome: AnswerOutcome;
  readonly on: CalendarDay;
}

export interface ShownJob {
  readonly key: string;
  readonly candidate: TaskCandidate;
  readonly firstShownOn: CalendarDay;
  readonly lastShownOn: CalendarDay;
  readonly withdrawnOn: CalendarDay | null;
  readonly answers: readonly GivenAnswer[];
  readonly hasUnansweredRowToday: boolean;
}

const SETTLING_OUTCOMES: ReadonlySet<AnswerOutcome> = new Set(['done', 'declined', 'not-yet']);

function byDayThenAsking(left: StoredTask, right: StoredTask): number {
  return left.local_date.localeCompare(right.local_date) || left.asking - right.asking;
}

function jobFrom(rows: readonly [StoredTask, ...StoredTask[]], today: CalendarDay): ShownJob {
  const latest = rows.at(-1) ?? rows[0];
  return {
    key: latest.job_key,
    candidate: latest.candidate,
    firstShownOn: rows[0].local_date,
    lastShownOn: latest.local_date,
    withdrawnOn: latest.withdrawn_reason === null ? null : latest.local_date,
    answers: rows.flatMap(({ outcome, local_date: on }) =>
      outcome === null ? [] : { outcome, on },
    ),
    hasUnansweredRowToday: rows.some(
      (row) => row.local_date === today && row.outcome === null && row.withdrawn_reason === null,
    ),
  };
}

/** Gathers the rows a job was shown on, one a day, into one history for each job. */
export function jobsShown(tasks: readonly StoredTask[], today: CalendarDay): readonly ShownJob[] {
  const rowsByKey = new Map<string, [StoredTask, ...StoredTask[]]>();
  for (const task of [...tasks].sort(byDayThenAsking)) {
    const rows = rowsByKey.get(task.job_key);
    if (rows === undefined) rowsByKey.set(task.job_key, [task]);
    else rows.push(task);
  }
  return [...rowsByKey.values()].map((rows) => jobFrom(rows, today));
}

export function isFrostJob(candidate: Pick<TaskCandidate, 'template_id'>): boolean {
  return isTemplateId(candidate.template_id) && familyOf(candidate.template_id) === 'frost.protect';
}

export function wasDone(job: ShownJob): boolean {
  return job.answers.some(({ outcome }) => outcome === 'done');
}

/**
 * Reports whether an answer ends a job for good. Only done ends a frost job: the frost still comes
 * to a plant whose gardener said not today.
 */
export function isSettled(job: ShownJob): boolean {
  if (isFrostJob(job.candidate)) return wasDone(job);
  return job.answers.some(({ outcome }) => SETTLING_OUTCOMES.has(outcome));
}

function wasAnsweredOn(job: ShownJob, today: CalendarDay): boolean {
  return job.answers.some(({ on }) => on === today);
}

/**
 * Reports whether a job already answered today stays off the page until tomorrow. A frost job does
 * not on the day of its own night, because tomorrow is after the frost.
 */
export function waitsUntilTomorrow(job: ShownJob, today: CalendarDay): boolean {
  const isTheNight = isFrostJob(job.candidate) && lastUsableDate(job.candidate) === today;
  return wasAnsweredOn(job, today) && !isTheNight;
}

/** Counts which time today a job is asked, so an answered row is left as the gardener left it. */
export function askingToday(job: ShownJob, today: CalendarDay): number {
  return job.answers.filter(({ on }) => on === today).length + 1;
}

export function isStillAhead(job: ShownJob, today: CalendarDay): boolean {
  return lastUsableDate(job.candidate) >= today;
}

export function isWaiting(job: ShownJob, today: CalendarDay): boolean {
  return job.withdrawnOn === null && !isSettled(job) && isStillAhead(job, today);
}
