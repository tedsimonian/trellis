import type { CalendarDay, UnitPreferences } from '@trellis/domain';
import { TOO_LATE_TEMPLATE_ID } from '@trellis/task-engine';

import { couldNotBeWritten, drawn } from '../model/drawn';
import { jobKey } from '../model/job-key';
import type { Season } from '../model/season';
import type { ComingUp } from './plant';

function nextDayBy(
  season: Season,
  after: CalendarDay,
  keyOf: (candidate: Season['days'][number]['released'][number]) => string | null,
): ReadonlyMap<string, CalendarDay> {
  const soonest = new Map<string, CalendarDay>();
  for (const day of season.days) {
    if (day.date <= after) continue;
    for (const candidate of day.released) {
      const key = keyOf(candidate);
      if (key !== null && !soonest.has(key)) soonest.set(key, day.date);
    }
  }
  return soonest;
}

export function nextDayBySpace(
  season: Season,
  after: CalendarDay,
): ReadonlyMap<string, CalendarDay> {
  return nextDayBy(season, after, (candidate) => candidate.garden_space_id);
}

const COMING_UP_ROWS = 5;

interface Upcoming {
  readonly candidate: Season['days'][number]['released'][number];
  readonly on: CalendarDay;
}

function upcomingFor(season: Season, after: CalendarDay, plantingId: string): readonly Upcoming[] {
  return season.days
    .filter((day) => day.date > after)
    .flatMap((day) =>
      day.released
        .filter((candidate) => candidate.planting_id === plantingId)
        .map((candidate) => ({ candidate, on: day.date })),
    );
}

function firstOf<T>(rows: readonly T[], keyOf: (row: T) => string): readonly T[] {
  const first = new Map<string, T>();
  for (const row of rows) {
    const key = keyOf(row);
    if (!first.has(key)) first.set(key, row);
  }
  return [...first.values()];
}

function written(upcoming: Upcoming, units: UnitPreferences): readonly ComingUp[] {
  const task = drawn(upcoming.candidate, upcoming.candidate.window_start, units);
  return couldNotBeWritten(task) ? [] : [{ headline: task.headline, on: upcoming.on }];
}

function isTooLateNotice(row: Upcoming): boolean {
  return row.candidate.template_id === TOO_LATE_TEMPLATE_ID;
}

function notAskingYet(
  season: Season,
  after: CalendarDay,
  plantingId: string,
  asking: ReadonlySet<string>,
): readonly Upcoming[] {
  return upcomingFor(season, after, plantingId).filter((row) => !asking.has(jobKey(row.candidate)));
}

export function tooLateNoticeFor(
  season: Season,
  after: CalendarDay,
  plantingId: string,
  asking: ReadonlySet<string>,
  units: UnitPreferences,
): string | null {
  const notice = notAskingYet(season, after, plantingId, asking).find(isTooLateNotice);
  return notice === undefined ? null : (written(notice, units)[0]?.headline ?? null);
}

export function comingUpFor(
  season: Season,
  after: CalendarDay,
  plantingId: string,
  asking: ReadonlySet<string>,
  units: UnitPreferences,
): readonly ComingUp[] {
  const jobs = firstOf(
    notAskingYet(season, after, plantingId, asking).filter((row) => !isTooLateNotice(row)),
    (row) => jobKey(row.candidate),
  );
  const rows = firstOf(
    jobs.flatMap((row) => written(row, units)),
    (row) => row.headline,
  );
  return rows.slice(0, COMING_UP_ROWS);
}
