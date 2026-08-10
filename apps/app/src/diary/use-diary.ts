import type { UnitPreferences } from '@trellis/domain';
import { useMemo } from 'react';

import { deviceDateOf } from '../day/calendar';
import { lastDate, loadSeason } from '../day/season';
import { noticeFor, type Notice } from '../notice';
import { useReachability } from '../reachability';
import { useRecord } from '../record/provider';
import { useClock } from '../use-clock';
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
  /** Tries the last failed save again. The one action the failed state offers. */
  readonly retry: () => void;
}

/** The season, read once for the life of the app. It is a bundled module. */
const SEASON = loadSeason();

/**
 * Follows the book.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The book and whatever the app could not check.
 */
export function useDiary(units: UnitPreferences): DiaryHandle {
  const clock = useClock();
  const today = deviceDateOf(clock);
  const reachability = useReachability();
  const record = useRecord();
  const log = record.log;

  const chrome = useMemo(() => bookChrome(SEASON, today), [today]);
  const rows = useMemo(
    () => (log === null ? null : bookRows(SEASON, log, today, units)),
    [log, today, units],
  );

  const notice = useMemo(() => {
    // A season that runs past today is not stale; one that stops short of today
    // is, and the book's last chapter is then older than the day it ends on.
    const reach = lastDate(SEASON) ?? today;
    return noticeFor({
      today,
      lastKnown: reach < today ? reach : today,
      reachability,
      saveFailed: record.saveFailed,
    });
  }, [today, reachability, record.saveFailed]);

  return { chrome, rows, notice, retry: record.retry };
}
