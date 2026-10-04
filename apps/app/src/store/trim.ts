import {
  type Calendar,
  calendarOf,
  type CalendarDay,
  type ClimateCell,
  formatIsoDate,
  HOURS_PER_DAY,
  parseIsoDate,
  type Planting,
  type PlantingStatus,
  WEEKLY_RELEASE_WINDOW_DAYS,
  WINDOW_BOUNDS_BY_FAMILY,
} from '@trellis/domain';
import { endOfTheGrowingSeason } from '@trellis/task-engine';

import { addDays } from '../model/calendar';
import type { WireSeededDay, WireSeededSeason } from '../generated/seeded-season';

const CARRIES_ON_BY_STATUS: Readonly<Record<PlantingStatus, boolean>> = {
  planned: false,
  active: true,
  overwintering: true,
  dormant: true,
  harvested: false,
  failed: false,
  removed: false,
};

const LONGEST_WINDOW_DAYS = Math.ceil(
  Math.max(...Object.values(WINDOW_BOUNDS_BY_FAMILY).map((bounds) => bounds.maxHours)) /
    HOURS_PER_DAY,
);

const PLAN_CARRY_DAYS = LONGEST_WINDOW_DAYS + WEEKLY_RELEASE_WINDOW_DAYS;

export interface TrimInput {
  readonly wire: WireSeededSeason;
  readonly today: CalendarDay;
  readonly answered: ReadonlySet<string>;
}

interface Span {
  readonly since: CalendarDay;
  readonly until: CalendarDay | null;
}

function inTheGardenSince(planting: Planting): CalendarDay {
  return planting.started_on ?? planting.stage_entered_on;
}

function spanOf(planting: Planting, climate: ClimateCell, calendar: Calendar): Span {
  const since = inTheGardenSince(planting);
  if (CARRIES_ON_BY_STATUS[planting.status]) return { since, until: null };
  const year = parseIsoDate(since).getUTCFullYear();
  const ends = formatIsoDate(endOfTheGrowingSeason(climate, calendar, year));
  return { since, until: ends > since ? ends : since };
}

function joins(run: Span, span: Span): boolean {
  return run.until === null || span.since <= run.until;
}

function laterOf(was: CalendarDay | null, is: CalendarDay | null): CalendarDay | null {
  if (was === null || is === null) return null;
  return was > is ? was : is;
}

function runsOf(spans: readonly Span[]): readonly Span[] {
  const runs: Span[] = [];
  for (const span of [...spans].sort((left, right) => left.since.localeCompare(right.since))) {
    const open = runs.at(-1);
    if (open !== undefined && joins(open, span)) {
      runs[runs.length - 1] = { since: open.since, until: laterOf(open.until, span.until) };
      continue;
    }
    runs.push(span);
  }
  return runs;
}

function seasonOpenedOn(wire: WireSeededSeason, today: CalendarDay): string {
  const spans = wire.spaces.flatMap((space) =>
    space.plantings.map((planting) => spanOf(planting, wire.climate, calendarOf(space))),
  );
  return runsOf(spans).at(-1)?.since ?? today;
}

function cutFor(wire: WireSeededSeason, today: CalendarDay): string {
  const floor = addDays(today, -PLAN_CARRY_DAYS) ?? today;
  const opened = seasonOpenedOn(wire, today);
  return opened < floor ? opened : floor;
}

function recordOf(day: WireSeededDay, answered: ReadonlySet<string>): WireSeededDay | null {
  const released = day.released.filter((candidate) => answered.has(candidate.id));
  if (released.length === 0) return null;
  if (
    released.length === day.released.length &&
    day.held.length === 0 &&
    day.withdrawn.length === 0
  )
    return day;
  return { date: day.date, released, held: [], withdrawn: [] };
}

function trimmedDays(
  days: readonly WireSeededDay[],
  cut: string,
  answered: ReadonlySet<string>,
): readonly WireSeededDay[] {
  const kept: WireSeededDay[] = [];
  for (const day of days) {
    if (day.date >= cut) {
      kept.push(day);
      continue;
    }
    const record = recordOf(day, answered);
    if (record !== null) kept.push(record);
  }
  return kept;
}

function sameDays(was: readonly WireSeededDay[], is: readonly WireSeededDay[]): boolean {
  return was.length === is.length && was.every((day, at) => day === is[at]);
}

export function trimmedSeason(input: TrimInput): WireSeededSeason {
  const { wire, today } = input;
  const cut = cutFor(wire, today);
  const days = trimmedDays(wire.days, cut, input.answered);
  const rows = wire.forecast.days.filter((day) => day.date >= cut);
  if (sameDays(wire.days, days) && rows.length === wire.forecast.days.length) return wire;
  return { ...wire, forecast: { ...wire.forecast, days: rows }, days };
}
