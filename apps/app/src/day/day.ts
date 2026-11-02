import {
  type CalendarDay,
  type HeldNote,
  type RainCoversWateringReason,
  type RainFellReason,
  type SowingOpensReason,
  type Task,
  type TaskCandidate,
  taskWindowState,
  type UnitPreferences,
} from '@trellis/domain';
import { familyOf, workGroupOf, type SeededDay } from '@trellis/task-engine';

import { HELD_SENTENCE, isNextYear } from '../held/spoken';
import { answersOn, settledBefore, type AnswerLog } from '../model/answer-log';
import { dayAndMonth, dayBounds } from '../model/calendar';
import { couldNotBeWritten, drawn } from '../model/drawn';
import { NOTHING_CLOSING_CLAUSE, nextTaskClause, restReasonLine, sowHeadline } from './copy';
import { dayOf, type Season } from '../model/season';
import { daysLeft } from './window';

export const DAY_MAX_CARDS = 4;

const CLOSING_WITHIN_DAYS = 7;

const RANK = {
  weather: 0,
  lastSowingDay: 1,
  late: 2,
  closing: 3,
  open: 4,
  unwritable: 5,
} as const;

function closesTodayAsSowing(task: Task, at: Date): boolean {
  return familyOf(task.template_id).startsWith('sow.') && daysLeft(task, at) === 0;
}

function writableRank(task: Task, at: Date): number {
  if (task.weather_dependent) return RANK.weather;
  if (closesTodayAsSowing(task, at)) return RANK.lastSowingDay;
  if (taskWindowState(task, at) === 'overdue') return RANK.late;
  return daysLeft(task, at) <= CLOSING_WITHIN_DAYS ? RANK.closing : RANK.open;
}

function rankOf(task: Task, at: Date): number {
  return couldNotBeWritten(task) ? RANK.unwritable : writableRank(task, at);
}

const SUPPLY_GROUPS: readonly string[] = ['acquire.seed', 'acquire.growing_medium'];

function isSupplyForSowing(task: Task): boolean {
  return SUPPLY_GROUPS.includes(workGroupOf(task.template_id));
}

function isSowing(task: Task): boolean {
  return familyOf(task.template_id).startsWith('sow.');
}

function servesSowing(supply: Task, job: Task): boolean {
  return (
    supply.planting_id !== null &&
    supply.planting_id === job.planting_id &&
    isSupplyForSowing(supply) &&
    isSowing(job)
  );
}

export function sowingServedBy(supply: Task, ordered: readonly Task[]): Task | null {
  return ordered.find((job) => servesSowing(supply, job)) ?? null;
}

export function compareForDay(left: Task, right: Task, at: Date): number {
  const byRank = rankOf(left, at) - rankOf(right, at);
  if (byRank !== 0) return byRank;
  const byDeadline = left.window_end.getTime() - right.window_end.getTime();
  if (byDeadline !== 0) return byDeadline;
  const byUrgency = right.urgency - left.urgency;
  return byUrgency === 0 ? left.id.localeCompare(right.id) : byUrgency;
}

export function orderForDay(tasks: readonly Task[], at: Date): Task[] {
  return supplyBeforeItsSowing([...tasks].sort((left, right) => compareForDay(left, right, at)));
}

function supplyBeforeItsSowing(sorted: readonly Task[]): Task[] {
  const jobOf = new Map(
    sorted.flatMap((task) => {
      const job = sowingServedBy(task, sorted);
      return job === null ? [] : [[task, job] as const];
    }),
  );
  const placed: Task[] = [];
  for (const task of sorted) {
    if (jobOf.has(task)) continue;
    for (const [supply, job] of jobOf) if (job === task) placed.push(supply);
    placed.push(task);
  }
  return placed;
}

function releasedBy(season: Season, date: CalendarDay): readonly TaskCandidate[] {
  return season.days.filter((day) => day.date <= date).flatMap((day: SeededDay) => day.released);
}

function coversDay(candidate: TaskCandidate, date: CalendarDay): boolean {
  const bounds = dayBounds(date);
  if (bounds === null) return false;
  return (
    candidate.window_start.getTime() < bounds.to.getTime() &&
    candidate.window_end.getTime() > bounds.from.getTime()
  );
}

function stillAsking(
  candidate: TaskCandidate,
  date: CalendarDay,
  settled: ReadonlySet<string>,
): boolean {
  return !settled.has(candidate.id) && coversDay(candidate, date);
}

export interface OpenJobsInput {
  readonly season: Season;
  readonly date: CalendarDay;
  readonly today: CalendarDay;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly log: AnswerLog;
}

export function jobsOn(input: OpenJobsInput): readonly Task[] {
  const answers = answersOn(input.log, input.today);
  const stack = orderedStack(input.season, input.date, input.at, input.units, input.log);
  return stack.filter((task) => answers[task.id] === undefined);
}

function orderedStack(
  season: Season,
  date: CalendarDay,
  at: Date,
  units: UnitPreferences,
  log: AnswerLog,
): Task[] {
  const settled = settledBefore(log, date);
  const seen = new Set<string>();
  const tasks: Task[] = [];
  for (const candidate of releasedBy(season, date)) {
    if (seen.has(candidate.id) || !stillAsking(candidate, date, settled)) continue;
    seen.add(candidate.id);
    tasks.push(drawn(candidate, at, units));
  }
  return orderForDay(tasks, at);
}

export function atMostOneUnwritable(tasks: readonly Task[]): readonly Task[] {
  const first = tasks.findIndex(couldNotBeWritten);
  return tasks.filter((task, at) => !couldNotBeWritten(task) || at === first);
}

export interface NextThing {
  readonly date: CalendarDay;
  readonly headline: string;
}

function nextThing(
  season: Season,
  date: CalendarDay,
  units: UnitPreferences,
  log: AnswerLog,
): NextThing | null {
  for (const day of season.days) {
    if (day.date <= date) continue;
    const bounds = dayBounds(day.date);
    if (bounds === null) continue;
    const first = orderedStack(season, day.date, bounds.from, units, log)[0];
    if (first !== undefined) return { date: day.date, headline: first.headline };
  }
  return null;
}

function anythingClosingThisWeek(season: Season, date: CalendarDay): boolean {
  const from = dayBounds(date)?.from ?? new Date(0);
  return season.days.some((day) =>
    day.released.some((candidate) => {
      const left = daysLeft(candidate, from);
      return left >= 0 && left <= CLOSING_WITHIN_DAYS;
    }),
  );
}

function rainClauseFor(held: readonly HeldNote[]): string | null {
  if (held.some((note) => note.reason.kind === 'watered_recently')) return null;
  const rain = held.flatMap((note) =>
    note.reason.kind === 'rain_covers_watering' ? [note.reason] : [],
  );
  const furthest = rain.reduce<RainCoversWateringReason | null>(
    (widest, reason) =>
      widest !== null && widest.forecast_days >= reason.forecast_days ? widest : reason,
    null,
  );
  if (furthest !== null) return HELD_SENTENCE.rain_covers_watering(furthest);
  const fell = held.flatMap((note) => (note.reason.kind === 'rain_fell' ? [note.reason] : []));
  const longest = fell.reduce<RainFellReason | null>(
    (widest, reason) => (widest !== null && widest.days >= reason.days ? widest : reason),
    null,
  );
  return longest === null ? null : HELD_SENTENCE.rain_fell(longest);
}

function soonestOpening(held: readonly HeldNote[]): CalendarDay | null {
  const opens = held.flatMap((note) =>
    note.reason.kind === 'sowing_opens' || note.reason.kind === 'list_opens'
      ? [note.reason.opens_on]
      : [],
  );
  return opens.reduce<CalendarDay | null>(
    (earliest, day) => (earliest !== null && earliest <= day ? earliest : day),
    null,
  );
}

function nextTaskClauseFor(held: readonly HeldNote[], next: NextThing | null): string | null {
  if (next !== null) return null;
  const soonest = soonestOpening(held);
  return soonest === null ? null : nextTaskClause(dayAndMonth(soonest));
}

function heldNextThing(season: Season, held: readonly HeldNote[]): NextThing | null {
  const soonest = soonestOpening(held);
  const note = held.find(
    (one) => one.reason.kind === 'sowing_opens' && one.reason.opens_on === soonest,
  );
  const name = note === undefined ? null : cropNameOf(season, note.planting_id);
  return soonest === null || name === null
    ? null
    : { date: soonest, headline: sowHeadline(name.toLowerCase()) };
}

function cropNameOf(season: Season, plantingId: string): string | null {
  const planting = season.spaces
    .flatMap((space) => space.plantings)
    .find((one) => one.id === plantingId);
  return planting === undefined
    ? null
    : (season.crops.get(planting.crop_slug)?.common_name ?? null);
}

function closedSowingLine(season: Season, note: HeldNote): string[] {
  if (note.reason.kind !== 'sowing_shut') return [];
  const name = cropNameOf(season, note.planting_id);
  return name === null ? [] : [`${name}: ${HELD_SENTENCE.sowing_shut(note.reason)}`];
}

function nextYearSowingLine(
  season: Season,
  date: CalendarDay,
  reason: SowingOpensReason,
  plantingId: string,
): [string, string][] {
  const name = cropNameOf(season, plantingId);
  if (name === null || !isNextYear(reason.opens_on, date)) return [];
  return [[name, `${name}: ${HELD_SENTENCE.sowing_opens(reason, date)}`]];
}

function nextYearSowingLines(
  season: Season,
  date: CalendarDay,
  held: readonly HeldNote[],
): string[] {
  const pairs = held.flatMap((note) =>
    note.reason.kind === 'sowing_opens'
      ? nextYearSowingLine(season, date, note.reason, note.planting_id)
      : [],
  );
  return [...new Map(pairs.reverse()).values()].reverse();
}

function closedSowingsFor(
  season: Season,
  date: CalendarDay,
  held: readonly HeldNote[],
): readonly string[] {
  return [
    ...new Set([
      ...held.flatMap((note) => closedSowingLine(season, note)),
      ...nextYearSowingLines(season, date, held),
    ]),
  ];
}

function restReasonFor(
  season: Season,
  date: CalendarDay,
  held: readonly HeldNote[],
  next: NextThing | null,
): string | null {
  const rain = rainClauseFor(held);
  const nextTask = nextTaskClauseFor(held, next);
  return restReasonLine([
    ...(rain === null ? [] : [rain]),
    ...(nextTask === null ? [] : [nextTask]),
    ...(anythingClosingThisWeek(season, date) ? [] : [NOTHING_CLOSING_CLAUSE]),
  ]);
}

export interface DayStack {
  readonly date: CalendarDay;
  readonly ordered: readonly Task[];
  readonly next: NextThing | null;
  readonly restReason: string | null;
  readonly closedSowings: readonly string[];
}

export function buildDay(
  season: Season,
  date: CalendarDay,
  at: Date,
  units: UnitPreferences,
  log: AnswerLog,
): DayStack | null {
  const day = dayOf(season, date);
  if (day === null) return null;
  const ordered = orderedStack(season, date, at, units, log);
  const next = nextThing(season, date, units, log) ?? heldNextThing(season, day.held);
  return {
    date,
    ordered,
    next,
    restReason: restReasonFor(season, date, day.held, next),
    closedSowings: closedSowingsFor(season, date, day.held),
  };
}
