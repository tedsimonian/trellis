import {
  NOTIFICATION_POLICY,
  taskWindowState,
  type Task,
  type TaskWindowState,
  type UnitPreferences,
} from '@trellis/domain';
import { retell } from '@trellis/task-engine';

import { weekdayIn } from '../timezone.js';
import { NOTHING_TO_DO_TODAY, bodyIfItFits, moreTodayLine, nextTaskLine } from './copy.js';
import type { Notification } from './message.js';
import { firstBy } from './order.js';

const ASKING_NOW: readonly TaskWindowState[] = ['open', 'approaching', 'overdue'];

const NEXT_THING_HORIZON_DAYS = 7;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export interface DigestInput {
  readonly tasks: readonly Task[];
  readonly at: Date;
  readonly timeZone: string;
  readonly units: UnitPreferences;
}

function isAskingNow(task: Task, at: Date): boolean {
  if (task.urgency < NOTIFICATION_POLICY.minimumDigestUrgency) return false;
  return ASKING_NOW.includes(taskWindowState(task, at));
}

function byNearerEnd(left: Task, right: Task): number {
  return (
    left.window_end.getTime() - right.window_end.getTime() ||
    right.urgency - left.urgency ||
    left.id.localeCompare(right.id)
  );
}

function bySoonerStart(left: Task, right: Task): number {
  return (
    left.window_start.getTime() - right.window_start.getTime() || left.id.localeCompare(right.id)
  );
}

function askingNow(tasks: readonly Task[], at: Date): readonly Task[] {
  return tasks.filter((task) => isAskingNow(task, at));
}

function nextToOpen(tasks: readonly Task[], at: Date): Task | null {
  const horizon = at.getTime() + NEXT_THING_HORIZON_DAYS * MILLISECONDS_PER_DAY;
  const upcoming = tasks.filter(
    (task) => taskWindowState(task, at) === 'scheduled' && task.window_start.getTime() <= horizon,
  );
  return firstBy(upcoming, bySoonerStart);
}

function activeDigest(named: Task, others: number, units: UnitPreferences): Notification {
  const words = retell(named, units);
  return {
    channel: 'digest.active',
    title: words.headline,
    body: others > 0 ? moreTodayLine(others) : bodyIfItFits(words.headline, words.card_body),
    taskIds: [],
    gardenSpaceId: named.garden_space_id,
  };
}

function quietDigest(next: Task | null, timeZone: string): Notification {
  const body = next === null ? null : nextTaskLine(weekdayIn(timeZone, next.window_start));
  return {
    channel: 'digest.quiet',
    title: NOTHING_TO_DO_TODAY,
    body,
    taskIds: [],
    gardenSpaceId: null,
  };
}

export function composeDigest(input: DigestInput): Notification {
  const asking = askingNow(input.tasks, input.at);
  const named = firstBy(asking, byNearerEnd);
  if (named !== null) return activeDigest(named, asking.length - 1, input.units);
  return quietDigest(nextToOpen(input.tasks, input.at), input.timeZone);
}
