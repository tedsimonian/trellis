import type { Task, TaskStatus, UnitPreferences } from '@trellis/domain';
import { synthesise } from '@trellis/task-engine';

import type { Reachability } from '../notice';
import { useReachability } from '../use-reachability';
import type { Answer, AnswerDraft, AnswerLog } from '../record/answers';
import { useRecord } from '../record/provider';
import { useOutbox } from '../record/use-outbox';
import { seasonSheet, type SeasonSheet } from '../season/sheet';
import { useClock } from '../use-clock';
import { useSeason } from '../use-season';
import { awayFor, type AwayRecord } from './away';
import { deviceDateOf } from './calendar';
import { jobsOn } from './day';
import { candidatesById, type Season } from './season';
import { dayScreen, type DayScreen } from './state';
import { useAway } from './use-away';

/**
 * The day the gardener is working through.
 *
 * The wall clock is not read here. It is read by the app's one clock, which
 * every screen shares, and handed down as an instant; every function below this
 * point takes that instant as an argument, which is the same rule the engine is
 * built on and the reason a season can be replayed at all.
 *
 * The stack is built once for the day and does not resort while the gardener is
 * working through it. That is a design system requirement rather than an
 * optimisation: a card that moved while it was being read would destroy the one
 * thing this screen is selling. A refreshed instant does not reorder it, because
 * `rankOf` ranks on window states and on whole days remaining and both are fixed
 * for the whole of one calendar day; what it does move is how far through the
 * day a window bar reads.
 *
 * What the gardener has answered lives above the tab bar rather than here,
 * because the diary reads the same log and two copies of it would disagree the
 * moment a job was marked done.
 */

/** What the Tasks screen is given. */
export interface DayHandle {
  /** The screen, or null until device storage has been read. */
  readonly screen: DayScreen | null;
  /**
   * The whole season, for the sheet that slides up over the day.
   *
   * Built here rather than where it is drawn, from the same season, the same
   * day, the same instant and the same answer log the screen above it is built
   * from. The sheet is the day's own context, so the two must never disagree
   * about which day it is or about what has been answered.
   */
  readonly sheet: SeasonSheet | null;
  /**
   * Every job the day is still asking for, or null until device storage has
   * been read.
   *
   * `jobsOn` rather than the stack behind the screen, and the two are different
   * questions. The stack is capped at `DAY_MAX_CARDS` in `day/day.ts` and the
   * stage is the first unanswered job in it, so a job at position 1 and a job
   * the cap held back are both carried by the day and on neither. This is what
   * a surface asking "does the day still carry this work" has to read, and the
   * task detail view is that surface.
   *
   * Built here for the reason the sheet above it is: from the same season, the
   * same day, the same instant and the same answer log the screen came out of,
   * so two readings of one day cannot disagree.
   */
  readonly openJobs: readonly Task[] | null;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
  /**
   * The season everything above was derived from.
   *
   * Handed over rather than loaded again, because the task detail view reads
   * the crop record and the justification behind the job on the stage and both
   * of those live here. Two readings of one bundled module would be two objects
   * that are equal and never identical, which is enough to make every derived
   * value recompute on every render.
   */
  readonly season: Season;
  /** Answers the job on the stage and advances to the next one. */
  readonly answer: (draft: AnswerDraft) => void;
  /** Tries the last failed save again. The one action the failed state offers. */
  readonly retry: () => void;
}

/**
 * What each answer means to the database's own status lattice.
 *
 * Exhaustive over `Answer`, so a fifth answer fails to compile here rather than
 * quietly falling through to `released`. A deferral is `released`: putting a job
 * off says nothing happened, so the job stands exactly where the engine left it.
 *
 * `Not yet` is `completed`, and that is not a slip. The job it answers is a
 * question, and the job was to go and look; the gardener did, and the question
 * has nothing left to ask. What they saw is a fact about the plant rather than
 * about the question, and the plant is not in this lattice at all: a stage that
 * did not move is `plantings.current_stage_key` staying where it is. Calling it
 * `expired` would say the gardener refused to answer.
 */
const STATUS_OF_ANSWER: Readonly<Record<Answer, TaskStatus>> = {
  done: 'completed',
  declined: 'expired',
  'not-today': 'released',
  'not-yet': 'completed',
};

/**
 * What the device believes a job's status is, for the outbox's own reading of
 * the lattice.
 *
 * A season the app is holding contains released jobs and nothing else: nothing
 * in it has ever been completed, cancelled or expired, because a status is not
 * part of a season and the app has no read of one. So the belief comes from the
 * answer log, which is the only thing on the device that knows a job has been
 * settled, and a job with no answer is `released`.
 *
 * Null for a job the season does not hold at all, which sends the answer anyway:
 * the database is the authority and a season the phone has not caught up with is
 * not a reason to throw an answer away.
 *
 * @param season - The gardener's season.
 * @param log - Everything they have answered, or null before the device answers.
 * @param taskId - The job in question.
 * @returns What the device believes, or null where it believes nothing.
 */
function statusOfTask(season: Season, log: AnswerLog | null, taskId: string): TaskStatus | null {
  if (log === null || !candidatesById(season).has(taskId)) return null;
  const answered = log.filter((record) => record.taskId === taskId).at(-1);
  // Nothing said means the job is where the engine left it. It is not `null`,
  // which means the device has no opinion at all, and the two are different to
  // the lattice: `released` lets an ordinary answer through and `null` is what
  // sends one blind.
  return answered === undefined ? 'released' : STATUS_OF_ANSWER[answered.answer];
}

/**
 * The headline of the most recently refused answer, or null.
 *
 * The most recent one alone, because a refusal is rare and two at once would be
 * a screen full of the product explaining itself. The words come from the job
 * rather than from the answer, because the gardener remembers the job.
 *
 * @param season - The gardener's season.
 * @param units - The two unit settings the headline is written in.
 * @param refused - Every refusal the outbox is holding.
 * @returns The headline, or null.
 */
function refusedHeadline(
  season: Season,
  units: UnitPreferences,
  refused: readonly { readonly record: { readonly taskId: string } }[],
): string | null {
  const last = refused.at(-1);
  if (last === undefined) return null;
  const candidate = candidatesById(season).get(last.record.taskId);
  return candidate === undefined
    ? null
    : synthesise(candidate, candidate.window_start, units).headline;
}

/** Everything the two readings below are derived from. */
interface ReadingInput {
  readonly season: Season;
  /** Everything the gardener has answered, or null before the device answers. */
  readonly log: AnswerLog | null;
  readonly today: string;
  readonly clock: Date;
  readonly units: UnitPreferences;
  readonly reachability: Reachability;
  /** True while the last save is still owed to device storage. */
  readonly saveFailed: boolean;
  /** The headline of the most recently refused answer, or null. */
  readonly refusedJob: string | null;
  /** What the device remembers about the last visit, or null while it is read. */
  readonly awayRecord: AwayRecord | null;
}

/**
 * The day, the season sheet over it and the jobs it is still asking for, or
 * three nulls until the log is in.
 *
 * The three are built together because both of the others are derived from the
 * day rather than from the clock: the day the screen settled on is the day they
 * are about, so a season that does not reach today shows its last known day on
 * all three. Deriving them apart is what would let them disagree.
 *
 * @param input - The season, the log, the instant and the gardener's settings.
 * @returns The screen, the sheet and the day's open jobs.
 */
function readingOf(input: ReadingInput): Pick<DayHandle, 'screen' | 'sheet' | 'openJobs'> {
  const { season, log, today, clock, units, reachability, saveFailed, refusedJob } = input;
  if (log === null) return { screen: null, sheet: null, openJobs: null };

  const screen = dayScreen({
    season,
    today,
    clock,
    units,
    log,
    reachability,
    saveFailed,
    refusedJob,
    away: awayFor(season, input.awayRecord, today),
  });
  return {
    screen,
    sheet: seasonSheet({ season, date: screen.date, at: screen.at, units, log }),
    openJobs: jobsOn({ season, date: screen.date, today, at: screen.at, units, log }),
  };
}

/**
 * Follows the day the gardener is working through.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the two ways to change it.
 */
export function useDay(units: UnitPreferences): DayHandle {
  const SEASON = useSeason();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const reachability = useReachability();
  const record = useRecord();
  const log = record.log;
  // Read and brought up to date here rather than at the screen, because the
  // sentence it feeds is one of the day's own notices and the day is the only
  // surface that draws it. See `scenario-coming-back.html`.
  const awayRecord = useAway(today);

  // The outbox drains from here because this is the first place with both halves
  // of what it needs: the log, and the season that says where the season came
  // from. It sends nothing while that answer is `device`, which is every season
  // the app can read today.
  const outbox = useOutbox({
    log,
    origin: SEASON.origin,
    statusOf: (taskId) => statusOfTask(SEASON, log, taskId),
  });
  // No guard on the log here: with no log the outbox holds no refusals, so this
  // is already null before it is asked.
  const refusedJob = refusedHeadline(SEASON, units, outbox.refused);
  const reading = readingOf({
    season: SEASON,
    log,
    today,
    clock,
    units,
    reachability,
    saveFailed: record.saveFailed,
    refusedJob,
    awayRecord,
  });

  return { ...reading, today, season: SEASON, answer: record.append, retry: record.retry };
}
