import {
  differenceInDays,
  formatIsoDate,
  lastUsableDate,
  type Task,
  taskWindowState,
} from '@trellis/domain';

import { familyOf, workGroupOf } from './templates.js';

export const DAY_MAX_CARDS = 4;

export const CLOSING_WITHIN_DAYS = 7;

const RANK = {
  weather: 0,
  lastSowingDay: 1,
  late: 2,
  closing: 3,
  open: 4,
  unwritable: 5,
} as const;

export type UnwritableTest = (task: Task) => boolean;

const NEVER_UNWRITABLE: UnwritableTest = () => false;

function daysLeftIn(task: Task, at: Date): number {
  return differenceInDays(new Date(formatIsoDate(at)), new Date(lastUsableDate(task)));
}

function closesTodayAsSowing(task: Task, at: Date): boolean {
  return familyOf(task.template_id).startsWith('sow.') && daysLeftIn(task, at) === 0;
}

function writableRank(task: Task, at: Date): number {
  if (task.weather_dependent) return RANK.weather;
  if (closesTodayAsSowing(task, at)) return RANK.lastSowingDay;
  return windowRank(task, at);
}

function windowRank(task: Task, at: Date): number {
  if (taskWindowState(task, at) === 'overdue') return RANK.late;
  return daysLeftIn(task, at) <= CLOSING_WITHIN_DAYS ? RANK.closing : RANK.open;
}

function rankOf(task: Task, at: Date, unwritable: UnwritableTest): number {
  return unwritable(task) ? RANK.unwritable : writableRank(task, at);
}

const SUPPLY_GROUPS: readonly string[] = ['acquire.seed', 'acquire.growing_medium'];

function isSupplyForSowing(task: Task): boolean {
  return SUPPLY_GROUPS.includes(workGroupOf(task.template_id));
}

function isSowing(task: Task): boolean {
  return familyOf(task.template_id).startsWith('sow.');
}

function servesSowing(supply: Task, job: Task): boolean {
  return (
    supply.planting_id !== null &&
    supply.planting_id === job.planting_id &&
    isSupplyForSowing(supply) &&
    isSowing(job)
  );
}

export function sowingServedBy(supply: Task, ordered: readonly Task[]): Task | null {
  return ordered.find((job) => servesSowing(supply, job)) ?? null;
}

export function compareForDay(
  left: Task,
  right: Task,
  at: Date,
  unwritable: UnwritableTest = NEVER_UNWRITABLE,
): number {
  const byRank = rankOf(left, at, unwritable) - rankOf(right, at, unwritable);
  if (byRank !== 0) return byRank;
  const byDeadline = left.window_end.getTime() - right.window_end.getTime();
  if (byDeadline !== 0) return byDeadline;
  const byUrgency = right.urgency - left.urgency;
  return byUrgency === 0 ? left.id.localeCompare(right.id) : byUrgency;
}

export function orderForDay(
  tasks: readonly Task[],
  at: Date,
  unwritable: UnwritableTest = NEVER_UNWRITABLE,
): Task[] {
  return supplyBeforeItsSowing(
    [...tasks].sort((left, right) => compareForDay(left, right, at, unwritable)),
  );
}

function suppliesOf(job: Task, jobOf: ReadonlyMap<Task, Task>): Task[] {
  return [...jobOf].filter(([, served]) => served === job).map(([supply]) => supply);
}

function supplyBeforeItsSowing(sorted: readonly Task[]): Task[] {
  const jobOf = new Map(
    sorted.flatMap((task) => {
      const job = sowingServedBy(task, sorted);
      return job === null ? [] : [[task, job] as const];
    }),
  );
  return sorted.flatMap((task) => (jobOf.has(task) ? [] : [...suppliesOf(task, jobOf), task]));
}
