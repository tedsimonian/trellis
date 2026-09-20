import type { CalendarDay, Task, TaskStatus, UnitPreferences } from '@trellis/domain';

import type { Reachability } from '../notice';
import { useReachability } from '../device/use-reachability';
import type { Answer, AnswerDraft, AnswerLog } from '../record/answers';
import { useRecord } from '../record/provider';
import { useOutbox } from '../record/use-outbox';
import { seasonSheet, type SeasonSheet } from '../season/sheet';
import { useClock } from '../device/use-clock';
import { useSeason } from '../use-season';
import { awayFor, type AwayRecord } from './away';
import { deviceDateOf } from '../model/calendar';
import { jobsOn } from './day';
import { drawn } from '../model/drawn';
import { candidatesById, type Season } from '../model/season';
import { dayScreen, type DayScreen } from './state';
import { useAway } from './use-away';

export interface DayHandle {
  readonly screen: DayScreen | null;
  readonly sheet: SeasonSheet | null;
  readonly openJobs: readonly Task[] | null;
  readonly today: CalendarDay;
  readonly season: Season;
  readonly answer: (draft: AnswerDraft) => void;
  readonly retry: () => void;
}

const STATUS_OF_ANSWER: Readonly<Record<Answer, TaskStatus>> = {
  done: 'completed',
  declined: 'expired',
  'not-today': 'released',
  'not-yet': 'completed',
};

function statusOfTask(season: Season, log: AnswerLog | null, taskId: string): TaskStatus | null {
  if (log === null || !candidatesById(season).has(taskId)) return null;
  const answered = log.filter((record) => record.taskId === taskId).at(-1);
  return answered === undefined ? 'released' : STATUS_OF_ANSWER[answered.answer];
}

function refusedHeadline(
  season: Season,
  units: UnitPreferences,
  refused: readonly { readonly record: { readonly taskId: string } }[],
): string | null {
  const last = refused.at(-1);
  if (last === undefined) return null;
  const candidate = candidatesById(season).get(last.record.taskId);
  return candidate === undefined ? null : drawn(candidate, candidate.window_start, units).headline;
}

interface ReadingInput {
  readonly season: Season;
  readonly log: AnswerLog | null;
  readonly today: CalendarDay;
  readonly clock: Date;
  readonly units: UnitPreferences;
  readonly reachability: Reachability;
  readonly saveFailed: boolean;
  readonly refusedJob: string | null;
  readonly awayRecord: AwayRecord | null;
}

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

export function useDay(units: UnitPreferences): DayHandle {
  const SEASON = useSeason();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const reachability = useReachability();
  const record = useRecord();
  const log = record.log;
  const awayRecord = useAway(today);

  const outbox = useOutbox({
    log,
    origin: SEASON.origin,
    statusOf: (taskId) => statusOfTask(SEASON, log, taskId),
  });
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
