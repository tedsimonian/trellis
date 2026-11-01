import {
  NOTIFICATION_POLICY,
  taskWindowState,
  type DateOrder,
  type Task,
  type TaskWindowState,
  type UnitPreferences,
} from '@trellis/domain';
import { answeredOnThePhone, retell, type JobGround, type PhoneAnswer } from '@trellis/task-engine';

import { calendarDayIn, weekdayIn } from '../timezone.js';
import { NOTHING_TO_DO_TODAY, bodyIfItFits, moreTodayLine, nextTaskLine } from './copy.js';
import type { Notification } from './message.js';
import { firstBy } from './order.js';

const ASKING_NOW: readonly TaskWindowState[] = ['open', 'approaching', 'overdue'];

const NEXT_THING_HORIZON_DAYS = 7;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export interface DigestInput {
  readonly tasks: readonly Task[];
  readonly answers: readonly PhoneAnswer[];
  readonly grounds: ReadonlyMap<string, JobGround>;
  readonly at: Date;
  readonly timeZone: string;
  readonly units: UnitPreferences;
  readonly dateOrder: DateOrder;
}

function isOpenToday(task: Task, at: Date): boolean {
  return ASKING_NOW.includes(taskWindowState(task, at));
}

function isAskingNow(task: Task, at: Date): boolean {
  return task.urgency >= NOTIFICATION_POLICY.minimumDigestUrgency && isOpenToday(task, at);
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

function nextToOpen(tasks: readonly Task[], at: Date): Task | null {
  const horizon = at.getTime() + NEXT_THING_HORIZON_DAYS * MILLISECONDS_PER_DAY;
  const upcoming = tasks.filter(
    (task) => taskWindowState(task, at) === 'scheduled' && task.window_start.getTime() <= horizon,
  );
  return firstBy(upcoming, bySoonerStart);
}

function moreTodayBody(headline: string, cardBody: string, others: number): string {
  const more = moreTodayLine(others);
  if (cardBody === '') return more;
  return bodyIfItFits(headline, `${cardBody} ${more}`) ?? more;
}

function activeDigest(
  named: Task,
  others: number,
  units: UnitPreferences,
  order: DateOrder,
): Notification {
  const words = retell(named, units, order);
  return {
    channel: 'digest.active',
    title: words.headline,
    body:
      others > 0
        ? moreTodayBody(words.headline, words.card_body, others)
        : words.card_body === ''
          ? null
          : bodyIfItFits(words.headline, words.card_body),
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

function stillAsked(input: DigestInput): readonly Task[] {
  const today = calendarDayIn(input.timeZone, input.at);
  return input.tasks.filter((task) => {
    const ground = input.grounds.get(task.garden_space_id);
    return ground === undefined || !answeredOnThePhone(ground, task, input.answers, today);
  });
}

export function composeDigest(input: DigestInput): Notification {
  const tasks = stillAsked(input);
  const named = firstBy(
    tasks.filter((task) => isAskingNow(task, input.at)),
    byNearerEnd,
  );
  if (named !== null) {
    const openToday = tasks.filter((task) => isOpenToday(task, input.at)).length;
    return activeDigest(named, openToday - 1, input.units, input.dateOrder);
  }
  return quietDigest(nextToOpen(tasks, input.at), input.timeZone);
}
