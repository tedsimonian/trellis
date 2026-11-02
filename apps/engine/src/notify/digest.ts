import {
  addDays,
  formatIsoDate,
  NOTIFICATION_POLICY,
  taskWindowState,
  type DateOrder,
  type Task,
  type TaskWindowState,
  type UnitPreferences,
} from '@trellis/domain';
import {
  answeredOnThePhone,
  compareForDay,
  DAY_MAX_CARDS,
  retell,
  type JobGround,
  type PhoneAnswer,
} from '@trellis/task-engine';

import { calendarDayIn, weekdayIn } from '../timezone.js';
import {
  NOTHING_TO_DO_TODAY,
  TOMORROW,
  bodyIfItFits,
  moreAfterBody,
  moreTodayLine,
  nextTaskLine,
} from './copy.js';
import type { Notification } from './message.js';
import { firstBy } from './order.js';

const ASKING_NOW: readonly TaskWindowState[] = ['open', 'approaching', 'overdue'];

const NEXT_THING_HORIZON_DAYS = 7;

const WINDOW_ZONE = 'UTC';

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
  const alone = moreTodayLine(others);
  if (cardBody === '') return alone;
  return bodyIfItFits(headline, `${cardBody} ${moreAfterBody(others)}`) ?? alone;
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

function dayNamed(next: Task, at: Date, timeZone: string): string {
  const tomorrow = addDays(new Date(`${calendarDayIn(timeZone, at)}T00:00:00Z`), 1);
  return formatIsoDate(next.window_start) === formatIsoDate(tomorrow)
    ? TOMORROW
    : weekdayIn(WINDOW_ZONE, next.window_start);
}

function quietDigest(next: Task | null, at: Date, timeZone: string): Notification {
  const body = next === null ? null : nextTaskLine(dayNamed(next, at, timeZone));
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
    (left, right) => compareForDay(left, right, input.at),
  );
  if (named !== null) {
    const openToday = tasks.filter((task) => isOpenToday(task, input.at)).length;
    const listed = Math.min(openToday, DAY_MAX_CARDS);
    return activeDigest(named, listed - 1, input.units, input.dateOrder);
  }
  return quietDigest(nextToOpen(tasks, input.at), input.at, input.timeZone);
}
