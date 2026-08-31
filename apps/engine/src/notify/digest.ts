import {
  NOTIFICATION_POLICY,
  taskWindowState,
  type Task,
  type TaskWindowState,
  type UnitPreferences,
} from '@trellis/domain';
import { retell } from '@trellis/task-engine';

import { weekdayIn } from '../timezone.js';
import { NOTHING_TO_DO_TODAY, bodyIfItFits, nextThingLine } from './copy.js';
import type { Notification } from './message.js';
import { firstBy } from './order.js';

/**
 * The daily digest, which is the entire scheduled notification surface.
 *
 * One message a day, at an hour of the gardener's own morning, and it is the
 * only thing this product schedules. There are no per-task reminders, no
 * closing-window warnings and above all no overdue nag: an overdue job is
 * carried inside the digest, once a day, in the same voice as everything else.
 *
 * Every decision here is pure. What the day holds arrives as a list of tasks
 * and an instant, and what comes back is one message, so the urgency gate, the
 * channel choice and every sentence are testable without a database, without a
 * handset and without waiting for seven in the morning anywhere.
 */

/** The window states that mean a job is asking now rather than later. */
const ASKING_NOW: readonly TaskWindowState[] = ['open', 'approaching', 'overdue'];

/**
 * How far ahead the quiet day looks for something to name.
 *
 * Seven days, which is the week the gardener is being told about. Naming a job
 * three weeks out on a morning with nothing to do is not reassurance, it is
 * filler, and every quiet body the design system writes is about the days
 * immediately around it.
 */
const NEXT_THING_HORIZON_DAYS = 7;

/** Milliseconds in one day, for measuring that horizon. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** What the digest needs to know, and it is all of it. */
export interface DigestInput {
  /** Every released task across every space this gardener owns. */
  readonly tasks: readonly Task[];
  /** The instant the digest is being composed at. */
  readonly at: Date;
  /** The gardener's own timezone, which is the clock their morning is on. */
  readonly timeZone: string;
  /**
   * Their two unit settings, as the account holds them this morning.
   *
   * The message states the job's own two lines, and twenty of the forty-eight
   * templates put a measurement in the card body, so the scale a gardener reads
   * their numbers in decides what this message says. It was composed without them until 29 August
   * 2026, off the sentence frozen onto the task at promotion, so a gardener who
   * answered the You tab's two unit rows after a task went out was sent that
   * task's figures in the scale they had left behind. `readDigestSubscribers`
   * has carried the pair since 22 August 2026 and this is what it is for.
   */
  readonly units: UnitPreferences;
}

/**
 * Whether a task is work the digest is allowed to speak about.
 *
 * Two gates, and they are different questions. Urgency 3 is plan section 2.4's
 * floor for appearing in the digest at all, which is what keeps a greenhouse
 * condition statement at 2 and a thermometer reading at 1 out of the budget
 * entirely. The window state is whether it is being asked for now: a job whose
 * window opens next Tuesday is not today's work, however urgent it will be.
 */
function isAskingNow(task: Task, at: Date): boolean {
  if (task.urgency < NOTIFICATION_POLICY.minimumDigestUrgency) return false;
  return ASKING_NOW.includes(taskWindowState(task, at));
}

/**
 * The order the digest picks its one job in.
 *
 * Copy rule 1: never count. "Three tasks due" is a badge written out as prose,
 * so the digest names the one thing or it names nothing, and if two genuinely
 * need doing it names the one with the nearer end. The second appears when the
 * first is done, which is also why naming the same job on two mornings running
 * is the rule working rather than the rule failing.
 *
 * Urgency breaks a tie, because two windows closing at the same instant are
 * still not the same size of loss, and the identity breaks the last one so that
 * two passes over one garden compose the same message.
 */
function byNearerEnd(left: Task, right: Task): number {
  return (
    left.window_end.getTime() - right.window_end.getTime() ||
    right.urgency - left.urgency ||
    left.id.localeCompare(right.id)
  );
}

/** The order a quiet day names what is coming in: soonest to open, then identity. */
function bySoonerStart(left: Task, right: Task): number {
  return (
    left.window_start.getTime() - right.window_start.getTime() || left.id.localeCompare(right.id)
  );
}

/** The one job an active digest is about, or null on a day with no work. */
function theOneThing(tasks: readonly Task[], at: Date): Task | null {
  return firstBy(
    tasks.filter((task) => isAskingNow(task, at)),
    byNearerEnd,
  );
}

/**
 * The next job to open, within the horizon, or null where there is none.
 *
 * Scheduled rather than open: this is what a quiet day says is coming, so a job
 * whose window is already open is either the work the active branch has already
 * named or something below the urgency floor, and neither is news.
 */
function nextToOpen(tasks: readonly Task[], at: Date): Task | null {
  const horizon = at.getTime() + NEXT_THING_HORIZON_DAYS * MILLISECONDS_PER_DAY;
  const upcoming = tasks.filter(
    (task) => taskWindowState(task, at) === 'scheduled' && task.window_start.getTime() <= horizon,
  );
  return firstBy(upcoming, bySoonerStart);
}

/** The message a day with work sends. */
function activeDigest(named: Task, units: UnitPreferences): Notification {
  // The task's own two lines, written again from its own figures rather than
  // read off the sentences promotion froze onto it. See `DigestInput.units` for
  // the scale, and `retell` for the other half, which is that a template
  // corrected after a card went out reaches the card this way and no other.
  const words = retell(named, units);
  return {
    channel: 'digest.active',
    title: words.headline,
    body: bodyIfItFits(words.headline, words.card_body),
    // Nothing claimed. See `Notification.taskIds`.
    taskIds: [],
    gardenSpaceId: named.garden_space_id,
  };
}

/** The message a day with no work sends. */
function quietDigest(next: Task | null, timeZone: string): Notification {
  const body = next === null ? null : nextThingLine(weekdayIn(timeZone, next.window_start));
  return {
    channel: 'digest.quiet',
    title: NOTHING_TO_DO_TODAY,
    body,
    taskIds: [],
    gardenSpaceId: null,
  };
}

/**
 * Composes one gardener's daily message.
 *
 * It always returns one. A quiet day still speaks, because silence is
 * indistinguishable from a broken sync and one silent line a day is what tells
 * a beginner the system is still watching. Whether it is actually sent is the
 * budget's decision and the stored preference's, neither of which is this
 * function's business.
 *
 * @param input - The gardener's open work, the instant, and their own timezone.
 * @returns The message.
 */
export function composeDigest(input: DigestInput): Notification {
  const named = theOneThing(input.tasks, input.at);
  if (named !== null) return activeDigest(named, input.units);
  return quietDigest(nextToOpen(input.tasks, input.at), input.timeZone);
}
