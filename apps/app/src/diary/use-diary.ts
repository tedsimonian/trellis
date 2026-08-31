import type { UnitPreferences } from '@trellis/domain';

import { deviceDateOf } from '../day/calendar';
import { lastForecastDateBy } from '../day/season';
import { noticeFor, type Notice } from '../notice';
import { useReachability } from '../use-reachability';
import { useRecord } from '../record/provider';
import { useClock } from '../use-clock';
import { useSeason } from '../use-season';
import { bookChrome, bookRows, type DiaryChrome, type DiaryRow } from './book';

/**
 * The diary.
 *
 * The same two facts the Tasks screen is built from, read the same way round:
 * the instant from the app's one clock, so the book cannot be a day behind the
 * stack, and the answer log from above the tab bar so that a job marked done on
 * the other tab is already here.
 *
 * The book is null for exactly one frame, while device storage is read. That is
 * what the skeleton is for, and it is the only loading state in the product: the
 * design system puts a skeleton in this lane and nowhere else, because the day
 * is cached and opens on what it already had.
 */

/** What the Diary screen is given. */
export interface DiaryHandle {
  /** The title's own line and the month strip, which draw before anything is read. */
  readonly chrome: DiaryChrome;
  /** The lane, or null until device storage has been read. */
  readonly rows: readonly DiaryRow[] | null;
  /** What the app could not check, or null when there is nothing to say. */
  readonly notice: Notice | null;
  /**
   * Today, as the phone's own calendar states it.
   *
   * Drawn with rather than merely derived from: the freshness band names the day
   * it was last sure of anything, and how that day is named depends on how long
   * ago it was. See `nearDayName`.
   */
  readonly today: string;
  /** Tries the last failed save again. The one action the failed state offers. */
  readonly retry: () => void;
}

/**
 * Follows the book.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The book and whatever the app could not check.
 */
export function useDiary(units: UnitPreferences): DiaryHandle {
  const SEASON = useSeason();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const reachability = useReachability();
  const record = useRecord();
  const log = record.log;

  const chrome = bookChrome(SEASON, today);
  const rows = log === null ? null : bookRows(SEASON, log, today, units);

  const notice = noticeFor({
    today,
    // How far the weather reaches, measured against the forecast, which is the
    // same reading the day takes through the same function. This measured the
    // plan instead until 25 August 2026, and the plan runs to the autumn frost
    // while the forecast runs about a week: on the committed seeded season the
    // day said the weather was last known on 24 August and the book, drawing the
    // same band off the same season, said 14 October. The band's own sentence is
    // "I have not been able to check your weather since", so one of those two was
    // stating the plan's reach as the weather's.
    lastKnown: lastForecastDateBy(SEASON, today),
    reachability,
    saveFailed: record.saveFailed,
    // Null here and read on the day, which is where every answer is given and
    // where the job a refusal names is. The book is a record of what happened
    // rather than a place anything is answered, so a refusal drawn over it would
    // be the product explaining itself on the one surface that is not about it.
    refusedJob: null,
    // Null here too, and for the same reason. A plan that moved is something
    // the day says once, on the day it happened, beside the work it moved. The
    // book is a record of what has already been done and nothing in it changed.
    replan: null,
    // Null here too. How long the gardener has been away is said on the first
    // surface after the session opens, which is the day, and it names a bed and
    // counts a day off a garden the book has no reading of. See `day/away.ts`.
    away: null,
    // Null here too. The offer is a question about work the product handed out
    // and never answered for, and it opens a screen; the book is the record of
    // what did happen, and nothing on it is a way in to changing the garden.
    offer: null,
    // Null here too, and for the same reason as the offer: it opens a screen
    // that changes the garden, and the book changes nothing. It is also a
    // question about what to plan next, and the book holds no plan.
    comingBack: null,
  });

  return { chrome, rows, notice, today, retry: record.retry };
}
