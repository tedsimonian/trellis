import {
  addDays,
  formatIsoDate,
  parseIsoDate,
  WEEKLY_RELEASE_WINDOW_DAYS,
  type CalendarDay,
  type JudgedCandidate,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';

import { plantingIdsWateredBy } from './watering.js';

export type HeldSince = ReadonlyMap<string, CalendarDay>;

export const NOTHING_HELD: HeldSince = new Map();

export const DAYS_HELD_BEFORE_JUMPING = WEEKLY_RELEASE_WINDOW_DAYS;

export const WEEKLY_BUDGET_REFUSAL = 'this gardener asked for ';

export function weeklyBudgetRefusal(cap: number, released: number): string {
  return (
    `${WEEKLY_BUDGET_REFUSAL}${String(cap)} jobs a week and has already had ` +
    `${String(released)} in the last ${String(WEEKLY_RELEASE_WINDOW_DAYS)} days`
  );
}

export function isWeeklyBudgetRefusal(reason: string | null): boolean {
  return reason?.startsWith(WEEKLY_BUDGET_REFUSAL) === true;
}

export interface HeldEvent {
  readonly keys: readonly string[];
  readonly outcome: 'released' | 'held';
}

export type JobOfACandidate = Pick<TaskCandidate, 'planting_id' | 'slot_values'>;

export function heldKeysOf(job: JobOfACandidate, family: TaskFamily): readonly string[] {
  return plantingIdsWateredBy(job).map((id) => `${id}|${family}`);
}

export function heldEventsOf(judged: readonly JudgedCandidate[]): readonly HeldEvent[] {
  return judged.flatMap(({ candidate, status, reason }): HeldEvent[] => {
    const keys = heldKeysOf(candidate, candidate.family);
    if (status === 'validated') return [{ keys, outcome: 'released' }];
    return isWeeklyBudgetRefusal(reason) ? [{ keys, outcome: 'held' }] : [];
  });
}

function heldAfterKey(
  held: Map<string, CalendarDay>,
  key: string,
  event: HeldEvent,
  on: CalendarDay,
): void {
  if (event.outcome === 'released') held.delete(key);
  else if (!held.has(key)) held.set(key, on);
}

export function heldAfter(
  held: HeldSince,
  events: readonly HeldEvent[],
  on: CalendarDay,
): HeldSince {
  const next = new Map(held);
  for (const event of events) {
    for (const key of event.keys) heldAfterKey(next, key, event, on);
  }
  return next;
}

export function hasBeenHeldLongEnough(
  held: HeldSince | undefined,
  job: JobOfACandidate,
  family: TaskFamily,
  today: CalendarDay,
): boolean {
  if (held === undefined || held.size === 0) return false;
  const latest = formatIsoDate(addDays(parseIsoDate(today), -DAYS_HELD_BEFORE_JUMPING));
  return heldKeysOf(job, family).some((key) => {
    const since = held.get(key);
    return since !== undefined && since <= latest;
  });
}
