import type { CalendarDay, Task, UnitPreferences } from '@trellis/domain';
import { useEffect, useState } from 'react';

import type { Reachability, RestNotice } from '../model/notice';
import { useReachability } from '../device/use-reachability';
import type { AnswerDraft, AnswerLog } from '../model/answer-log';
import { useAnswerLog } from '../store/answer-log';
import { useAnswerSync } from '../answer-sync/answer-sync';
import { useClock } from '../device/use-clock';
import { useSeason } from '../store/season';
import { awayCheckIn, awayFor, checkInOwed, type AwayRecord } from '../store/away-record';
import type { AwayCheckIn } from '../model/away';
import { deviceDateOf, type DeviceInstant } from '../model/calendar';
import { jobsOn } from './day';
import { drawn } from '../model/drawn';
import { candidatesById, type Season } from '../model/season';
import { dayScreenModel, type DayScreenModel } from './day-screen-model';
import { useAway } from '../store/use-away';
import type { ListedDay, ListedTask } from './listing';
import { readListedDay, writeListedDay } from './listing-store';

export interface DayHandle {
  readonly screen: DayScreenModel | null;
  readonly openJobs: readonly Task[] | null;
  readonly today: CalendarDay;
  readonly season: Season;
  readonly answer: (draft: AnswerDraft) => void;
  readonly retry: () => void;
  readonly checkIn: AwayCheckIn | null;
  readonly checkInOwed: boolean;
  readonly finishCheckIn: () => void;
  readonly markCheckInShown: () => void;
  readonly showMore: () => void;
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
  readonly clock: DeviceInstant;
  readonly units: UnitPreferences;
  readonly reachability: Reachability;
  readonly saveFailed: boolean;
  readonly refusedJob: string | null;
  readonly awayRecord: AwayRecord | null;
  readonly rest: RestNotice;
  readonly listed: ListedDay | null;
}

function readingOf(input: ReadingInput): Pick<DayHandle, 'screen' | 'openJobs'> {
  const { season, log, today, clock, units, reachability, saveFailed, refusedJob } = input;
  if (log === null) return { screen: null, openJobs: null };

  const screen = dayScreenModel({
    season,
    today,
    clock,
    units,
    log,
    reachability,
    saveFailed,
    refusedJob,
    away: awayFor(season, input.awayRecord, today, log),
    rest: input.rest,
    listed: input.listed,
  });
  return {
    screen,
    openJobs: jobsOn({ season, date: screen.date, today, at: screen.at, units, log }),
  };
}

interface Reading {
  readonly on: CalendarDay;
  readonly listed: ListedDay | null;
}

function sameListed(left: readonly ListedTask[], right: readonly ListedTask[]): boolean {
  return (
    left.length === right.length &&
    left.every((task, at) => task.id === right[at]?.id && task.headline === right[at].headline)
  );
}

function useListedDay(today: CalendarDay): {
  readonly ready: boolean;
  readonly listed: ListedDay | null;
  readonly keep: (tasks: readonly ListedTask[]) => void;
  readonly keepIfChanged: (tasks: readonly ListedTask[]) => void;
} {
  const [reading, setReading] = useState<Reading | null>(null);
  const ready = reading?.on === today;

  useEffect(() => {
    let live = true;
    void readListedDay(today).then((stored) => {
      if (live) setReading({ on: today, listed: stored });
    });
    return () => {
      live = false;
    };
  }, [today]);

  const listed = ready ? reading.listed : null;
  const keep = (tasks: readonly ListedTask[]): void => {
    const next = { date: today, tasks };
    setReading({ on: today, listed: next });
    void writeListedDay(next);
  };
  return {
    ready,
    listed,
    keep,
    keepIfChanged: (tasks) => {
      if (!sameListed(listed?.tasks ?? [], tasks)) keep(tasks);
    },
  };
}

export function useDay(units: UnitPreferences, rest: RestNotice): DayHandle {
  const SEASON = useSeason();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const reachability = useReachability();
  const answerLog = useAnswerLog();
  const listing = useListedDay(today);
  const log = listing.ready ? answerLog.shown : null;
  const away = useAway(today);

  const { refused } = useAnswerSync();
  const refusedJob = refusedHeadline(SEASON, units, refused);
  const reading = readingOf({
    season: SEASON,
    log,
    today,
    clock,
    units,
    reachability,
    saveFailed: answerLog.saveFailed,
    refusedJob,
    awayRecord: away.record,
    rest,
    listed: listing.listed,
  });
  const screen = reading.screen;

  useEffect(() => {
    if (screen !== null) listing.keepIfChanged(screen.listed);
  });

  return {
    ...reading,
    today,
    season: SEASON,
    answer: answerLog.append,
    retry: answerLog.retry,
    checkIn: awayCheckIn(SEASON, away.record, today),
    checkInOwed: checkInOwed(away.record, today),
    finishCheckIn: away.finishCheckIn,
    markCheckInShown: away.markCheckInShown,
    showMore: () => {
      if (screen !== null) listing.keep([...screen.listed, ...screen.more]);
    },
  };
}
