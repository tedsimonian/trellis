import {
  type CalendarDay,
  type HeldNote,
  isContainerResting,
  type ListOpensReason,
  isResting,
  lastUsableDate,
  parseIsoDate,
  type RainCoversWateringReason,
  type RainFellReason,
  type SowingOpensReason,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import {
  CLOSING_WITHIN_DAYS,
  frostNightPhrase,
  orderForDay,
  type SeededDay,
} from '@trellis/task-engine';

import { HELD_SENTENCE, isNextYear } from '../held/spoken';
import { answersOn, answeredTaskIdsBefore, type AnswerLog } from '../model/answer-log';
import {
  dayAndMonth,
  dayBounds,
  daysBetween,
  deviceDateOf,
  type DeviceInstant,
} from '../model/calendar';
import { couldNotBeWritten, drawn } from '../model/drawn';
import {
  NOTHING_CLOSING_CLAUSE,
  getSuppliesHeadline,
  nextTaskClause,
  restReasonLine,
  sowHeadline,
} from './copy';
import { dayOf, spaceIn, type Season } from '../model/season';
import { daysLeft } from './window';

function isPaused(season: Season, candidate: TaskCandidate): boolean {
  const space = spaceIn(season, candidate.garden_space_id);
  if (space === null) return false;
  if (isResting(space)) return true;
  const planting = space.plantings.find((one) => one.id === candidate.planting_id);
  const container = space.containers.find((one) => one.id === planting?.container_id);
  return container !== undefined && isContainerResting(container);
}

export interface PausedSpaces {
  readonly spaces: readonly { readonly id: string; readonly name: string }[];
  readonly all: boolean;
}

export function pausedSpacesIn(season: Season): PausedSpaces {
  const spaces = season.spaces.filter(isResting).map(({ id, name }) => ({ id, name }));
  return { spaces, all: spaces.length > 0 && spaces.length === season.spaces.length };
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
  answeredBefore: ReadonlySet<string>,
): boolean {
  return !answeredBefore.has(candidate.id) && coversDay(candidate, date);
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

function askingOn(season: Season, date: CalendarDay, log: AnswerLog): TaskCandidate[] {
  const answeredBefore = answeredTaskIdsBefore(log, date);
  const answered = answersOn(log, date);
  const asking = new Map<string, TaskCandidate>();
  for (const candidate of releasedBy(season, date)) {
    const paused = answered[candidate.id] === undefined && isPaused(season, candidate);
    if (!paused && !asking.has(candidate.id) && stillAsking(candidate, date, answeredBefore)) {
      asking.set(candidate.id, candidate);
    }
  }
  return [...asking.values()];
}

const FROST_NIGHT_SLOT = 'frost_night';

function withFrostNightAsShown(candidate: TaskCandidate, at: Date): TaskCandidate {
  if (typeof candidate.slot_values[FROST_NIGHT_SLOT] !== 'string') return candidate;
  const night = lastUsableDate(candidate);
  const nightsAway = daysBetween(deviceDateOf(at as DeviceInstant), night) ?? 0;
  return {
    ...candidate,
    slot_values: {
      ...candidate.slot_values,
      [FROST_NIGHT_SLOT]: frostNightPhrase(nightsAway, parseIsoDate(night)),
    },
  };
}

function drawnInOrder(
  candidates: readonly TaskCandidate[],
  at: Date,
  units: UnitPreferences,
): Task[] {
  const tasks = candidates.map((candidate) =>
    drawn(withFrostNightAsShown(candidate, at), at, units),
  );
  return orderForDay(tasks, at, couldNotBeWritten);
}

function orderedStack(
  season: Season,
  date: CalendarDay,
  at: Date,
  units: UnitPreferences,
  log: AnswerLog,
): Task[] {
  return drawnInOrder(askingOn(season, date, log), at, units);
}

export function atMostOneUnwritable(tasks: readonly Task[]): readonly Task[] {
  const first = tasks.findIndex(couldNotBeWritten);
  return tasks.filter((task, at) => !couldNotBeWritten(task) || at === first);
}

export interface NextThing {
  readonly date: CalendarDay;
  readonly headline: string;
}

function firstNotOpenOn(
  season: Season,
  day: CalendarDay,
  units: UnitPreferences,
  log: AnswerLog,
  openToday: ReadonlySet<string>,
): NextThing | null {
  const bounds = dayBounds(day);
  if (bounds === null) return null;
  const asking = askingOn(season, day, log);
  if (asking.every((candidate) => openToday.has(candidate.id))) return null;
  const first = drawnInOrder(asking, bounds.from, units).find((task) => !openToday.has(task.id));
  return first === undefined ? null : { date: day, headline: first.headline };
}

function nextThing(
  season: Season,
  date: CalendarDay,
  units: UnitPreferences,
  log: AnswerLog,
  openToday: ReadonlySet<string>,
): NextThing | null {
  for (const day of season.days) {
    if (day.date <= date) continue;
    const found = firstNotOpenOn(season, day.date, units, log, openToday);
    if (found !== null) return found;
  }
  return null;
}

function anythingClosingThisWeek(season: Season, date: CalendarDay): boolean {
  const from = dayBounds(date)?.from ?? new Date(0);
  return season.days.some((day) =>
    day.released.some((candidate) => {
      const left = daysLeft(candidate, from);
      return !isPaused(season, candidate) && left >= 0 && left <= CLOSING_WITHIN_DAYS;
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

type OpeningReason = SowingOpensReason | ListOpensReason;

function openingOf(note: HeldNote): OpeningReason | null {
  return note.reason.kind === 'sowing_opens' || note.reason.kind === 'list_opens'
    ? note.reason
    : null;
}

function soonestOpening(held: readonly HeldNote[]): CalendarDay | null {
  const opens = held.flatMap((note) => {
    const opening = openingOf(note);
    return opening === null ? [] : [opening.opens_on];
  });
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

interface HeldOpening {
  readonly plantingId: string;
  readonly opening: OpeningReason;
}

function soonestHeldOpening(held: readonly HeldNote[]): HeldOpening | null {
  const openings = held.flatMap((note) => {
    const opening = openingOf(note);
    return opening === null ? [] : [{ plantingId: note.planting_id, opening }];
  });
  return openings.reduce<HeldOpening | null>(
    (earliest, one) =>
      earliest !== null && earliest.opening.opens_on <= one.opening.opens_on ? earliest : one,
    null,
  );
}

function heldNextThing(season: Season, held: readonly HeldNote[]): NextThing | null {
  const soonest = soonestHeldOpening(held);
  const name = soonest === null ? null : cropNameOf(season, soonest.plantingId);
  return soonest === null || name === null
    ? null
    : {
        date: soonest.opening.opens_on,
        headline: openingHeadline(soonest.opening, name.toLowerCase()),
      };
}

function openingHeadline(opening: OpeningReason, crop: string): string {
  return opening.kind === 'list_opens' ? getSuppliesHeadline(crop) : sowHeadline(crop);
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

function warmNightsLine(season: Season, note: HeldNote): string[] {
  if (note.reason.kind !== 'plant_out_waits_for_warm_nights') return [];
  const name = cropNameOf(season, note.planting_id);
  return name === null ? [] : [`${name}: ${HELD_SENTENCE.plant_out_waits_for_warm_nights()}`];
}

function hardeningWaitLine(season: Season, note: HeldNote): string[] {
  if (note.reason.kind !== 'hardening_waits_for_weather') return [];
  const name = cropNameOf(season, note.planting_id);
  return name === null
    ? []
    : [`${name}: ${HELD_SENTENCE.hardening_waits_for_weather(note.reason)}`];
}

function hardeningWaitsFor(season: Season, held: readonly HeldNote[]): readonly string[] {
  return [...new Set(held.flatMap((note) => hardeningWaitLine(season, note)))];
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
      ...held.flatMap((note) => warmNightsLine(season, note)),
      ...nextYearSowingLines(season, date, held),
    ]),
  ];
}

function nothingDueClauseFor(
  season: Season,
  date: CalendarDay,
  held: readonly HeldNote[],
  next: NextThing | null,
): readonly string[] {
  const nothingDue =
    !anythingClosingThisWeek(season, date) && !nextIsBeyondThisWeek(held, next, date);
  return nothingDue ? [NOTHING_CLOSING_CLAUSE] : [];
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
    ...nothingDueClauseFor(season, date, held, next),
  ]);
}

function daysUntilNext(
  held: readonly HeldNote[],
  next: NextThing | null,
  date: CalendarDay,
): number | null {
  const soonest = next?.date ?? soonestOpening(held);
  return soonest === null ? null : daysBetween(date, soonest);
}

function nextIsBeyondThisWeek(
  held: readonly HeldNote[],
  next: NextThing | null,
  date: CalendarDay,
): boolean {
  const days = daysUntilNext(held, next, date);
  return days !== null && days > CLOSING_WITHIN_DAYS;
}

export interface DayStack {
  readonly date: CalendarDay;
  readonly ordered: readonly Task[];
  readonly next: NextThing | null;
  readonly restReason: string | null;
  readonly closedSowings: readonly string[];
  readonly hardeningWaits: readonly string[];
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
  const openToday = new Set(ordered.map((task) => task.id));
  const next = nextThing(season, date, units, log, openToday) ?? heldNextThing(season, day.held);
  return {
    date,
    ordered,
    next,
    restReason: restReasonFor(season, date, day.held, next),
    closedSowings: closedSowingsFor(season, date, day.held),
    hardeningWaits: hardeningWaitsFor(season, day.held),
  };
}
