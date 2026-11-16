import {
  differenceInDays,
  formatIsoDate,
  lastUsableDate,
  type Task,
  type TaskFamily,
  taskWindowState,
} from '@trellis/domain';

import { bundledPlantingIds } from './supply.js';
import { familyOf, templateIdOf, workGroupOf } from './templates.js';

export const DAY_MAX_CARDS = 4;

export const CLOSING_WITHIN_DAYS = 7;

const RANK = {
  protect: 0,
  weather: 1,
  lastSowingDay: 2,
  late: 3,
  closing: 4,
  open: 5,
  unwritable: 6,
} as const;

const PROTECT_FAMILIES: readonly TaskFamily[] = ['frost.protect', 'heat.protect'];

function isProtectCard(task: Task): boolean {
  return PROTECT_FAMILIES.includes(familyOf(templateIdOf(task)));
}

export type UnwritableTest = (task: Task) => boolean;

const NEVER_UNWRITABLE: UnwritableTest = () => false;

export function dayListLength(
  tasks: readonly Task[],
  unwritable: UnwritableTest = NEVER_UNWRITABLE,
): number {
  const protectCount = tasks.filter((task) => isProtectCard(task) && !unwritable(task)).length;
  return Math.max(DAY_MAX_CARDS, protectCount);
}

function daysLeftIn(task: Task, at: Date): number {
  return differenceInDays(new Date(formatIsoDate(at)), new Date(lastUsableDate(task)));
}

function closesTodayAsSowing(task: Task, at: Date): boolean {
  return (isSowing(task) || isSupplyForSowing(task)) && daysLeftIn(task, at) === 0;
}

function writableRank(task: Task, at: Date): number {
  if (isProtectCard(task)) return RANK.protect;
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
  return SUPPLY_GROUPS.includes(workGroupOf(templateIdOf(task)));
}

function isSowing(task: Task): boolean {
  return familyOf(templateIdOf(task)).startsWith('sow.');
}

function servesSowing(supply: Task, job: Task): boolean {
  return (
    job.planting_id !== null &&
    bundledPlantingIds(supply).includes(job.planting_id) &&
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
  const bySupply = Number(isSupplyForSowing(right)) - Number(isSupplyForSowing(left));
  if (bySupply !== 0) return bySupply;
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

function supplyBeforeItsSowing(sorted: readonly Task[]): Task[] {
  const lifted = new Set<Task>();
  const liftedBefore = new Map<Task, Task[]>();
  sorted.forEach((job, index) => {
    const supplies = sorted
      .slice(index + 1)
      .filter((task) => !lifted.has(task) && servesSowing(task, job));
    supplies.forEach((supply) => lifted.add(supply));
    liftedBefore.set(job, supplies);
  });
  return sorted.flatMap((task) =>
    lifted.has(task) ? [] : [...(liftedBefore.get(task) ?? []), task],
  );
}
