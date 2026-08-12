import type { UnitPreferences } from '@trellis/domain';

import { useReachability } from '../reachability';
import { answersOn, type AnswerDraft } from '../record/answers';
import { useRecord } from '../record/provider';
import { seasonSheet, type SeasonSheet } from '../season/sheet';
import { useClock } from '../use-clock';
import { deviceDateOf } from './calendar';
import { loadSeason, type Season } from './season';
import { dayScreen, type DayScreen } from './state';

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

/** The season, read once for the life of the app. It is a bundled module. */
const SEASON = loadSeason();

/**
 * Follows the day the gardener is working through.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the two ways to change it.
 */
export function useDay(units: UnitPreferences): DayHandle {
  const clock = useClock();
  const today = deviceDateOf(clock);
  const reachability = useReachability();
  const record = useRecord();
  const log = record.log;

  const screen =
    log === null
      ? null
      : dayScreen({
          season: SEASON,
          today,
          clock,
          units,
          answers: answersOn(log, today),
          reachability,
          saveFailed: record.saveFailed,
        });

  // The sheet is derived from the day rather than from the clock, because the
  // day the screen settled on is the day the sheet is about: a season that does
  // not reach today shows its last known day on both.
  const sheet =
    screen === null || log === null
      ? null
      : seasonSheet({ season: SEASON, date: screen.date, at: screen.at, units, log });

  return { screen, sheet, today, season: SEASON, answer: record.append, retry: record.retry };
}
