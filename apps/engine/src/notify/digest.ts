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
  dayListLength,
  familyOf,
  orderForDay,
  retell,
  type JobGround,
  templateIdOf,
  type PhoneAnswer,
} from '@trellis/task-engine';

import { calendarDayIn, weekdayIn } from '../timezone.js';
import {
  NOTHING_TO_DO_TODAY,
  TOMORROW,
  bodyIfItFits,
  firstSentence,
  lowThenMoreLine,
  moreAfterBody,
  moreTodayLine,
  namedTaskLine,
  nextTaskLine,
  nightLow,
  tasksTodayTitle,
} from './copy.js';
import type { Notification } from './message.js';
import { firstBy } from './order.js';

const ASKING_NOW: readonly TaskWindowState[] = ['open', 'approaching', 'overdue'];

const NEXT_THING_HORIZON_DAYS = 7;

const WINDOW_ZONE = 'UTC';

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
  const horizon = addDays(at, NEXT_THING_HORIZON_DAYS).getTime();
  const upcoming = tasks.filter(
    (task) => taskWindowState(task, at) === 'scheduled' && task.window_start.getTime() <= horizon,
  );
  return firstBy(upcoming, bySoonerStart);
}

const TEMPERATURE_MINIMUM_SLOT = 'temperature_min';

function frostLowOf(task: Task, units: UnitPreferences): string | null {
  const minimum = task.slot_values[TEMPERATURE_MINIMUM_SLOT];
  if (familyOf(templateIdOf(task)) !== 'frost.protect' || typeof minimum !== 'number') return null;
  return nightLow(minimum, units);
}

function moreTodayBody(
  headline: string,
  cardBody: string,
  others: number,
  low: string | null,
): string {
  const alone = moreTodayAlone(headline, others, low);
  return cardBody === '' ? alone : (cardBodyThatFits(headline, cardBody, others) ?? alone);
}

function moreTodayAlone(headline: string, others: number, low: string | null): string {
  const withLow = low === null ? null : bodyIfItFits(headline, lowThenMoreLine(low, others));
  return withLow ?? moreTodayLine(others);
}

function cardBodyThatFits(headline: string, cardBody: string, others: number): string | null {
  const more = moreAfterBody(others);
  const lead = firstSentence(cardBody);
  return (
    bodyIfItFits(headline, `${cardBody} ${more}`) ??
    bodyIfItFits(headline, `${lead} ${more}`) ??
    bodyIfItFits(headline, lead)
  );
}

function loneCardBody(headline: string, cardBody: string): string | null {
  return cardBody === ''
    ? null
    : (bodyIfItFits(headline, cardBody) ?? bodyIfItFits(headline, firstSentence(cardBody)));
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
        ? moreTodayBody(words.headline, words.card_body, others, frostLowOf(named, units))
        : loneCardBody(words.headline, words.card_body),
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

function openButNotUrgent(
  named: Task,
  listed: number,
  units: UnitPreferences,
  order: DateOrder,
): Notification {
  const title = tasksTodayTitle(listed);
  return {
    channel: 'digest.quiet',
    title,
    body: bodyIfItFits(title, namedTaskLine(retell(named, units, order).headline, listed - 1)),
    taskIds: [],
    gardenSpaceId: null,
  };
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
  const [named] = orderForDay(
    tasks.filter((task) => isAskingNow(task, input.at)),
    input.at,
  );
  if (named !== undefined) {
    const openToday = tasks.filter((task) => isOpenToday(task, input.at));
    const listed = Math.min(openToday.length, dayListLength(openToday));
    return activeDigest(named, listed - 1, input.units, input.dateOrder);
  }
  const open = tasks.filter((task) => isOpenToday(task, input.at));
  const [first] = orderForDay(open, input.at);
  if (first !== undefined) {
    const listed = Math.min(open.length, dayListLength(open));
    return openButNotUrgent(first, listed, input.units, input.dateOrder);
  }
  return quietDigest(nextToOpen(tasks, input.at), input.at, input.timeZone);
}
