import {
  addDays,
  calendarDay,
  type CalendarDay,
  type ClimateCell,
  defaultUnitPreferences,
  FORECAST_HORIZON_DAYS,
  type ForecastDays,
  type ForecastReading,
  formatIsoDate,
  type GardenSpace,
  type HeldNote,
  type JudgedCandidate,
  lastUsableDate,
  minutesAWeekOf,
  parseIsoDate,
  recentRainAsOf,
  type Task,
  type TaskCandidate,
  type TimeInvestment,
  type UnitPreferences,
  WEEKLY_RELEASE_WINDOW_DAYS,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import {
  type ForecastReach,
  type GenerationContext,
  type HeldCandidate,
  RECENT_RELEASE_DAYS,
} from './context.js';
import { generateCandidates } from './generate.js';
import { settledSpace } from './end.js';
import {
  heldAfter,
  heldEventsOf,
  heldKeysOf,
  NOTHING_HELD,
  type HeldEvent,
  type HeldSince,
} from './held.js';
import { releasedAgainstTheWeek } from './supply.js';
import type { SeasonWeather } from './frost-anchor.js';
import {
  frostNightHasGone,
  supersededWeatherTasks,
  supersessionsHonoured,
} from './weather-supersession.js';
import { plantingsToldTooLate } from './too-late-notice.js';
import { theDayCanBeJudged, unjustifiedWeatherTasks } from './withdrawal.js';
import { latestSeasonEnd } from './frost-anchor.js';
import { synthesise } from './synthesise.js';
import { validateCandidates } from './validate.js';

export interface SeededDay {
  readonly date: CalendarDay;
  readonly released: readonly TaskCandidate[];
  readonly held: readonly HeldNote[];
  readonly heldByBudget: readonly string[];
  readonly withdrawn: readonly TaskCandidate[];
}

export type DrawTask = (candidate: TaskCandidate, createdAt: Date, units: UnitPreferences) => Task;

function synthesiseMonthFirst(
  candidate: TaskCandidate,
  createdAt: Date,
  units: UnitPreferences,
): Task {
  return synthesise(candidate, createdAt, units, 'month_first');
}

export interface SeasonInput {
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  readonly forecast: ForecastReading;
  readonly sensorRainDays?: readonly CalendarDay[];
  readonly from: CalendarDay;
  readonly awaySince?: CalendarDay | null;
  readonly timeInvestment?: TimeInvestment | null;
  readonly carried?: readonly SeededDay[];
  readonly answered?: readonly string[];
  readonly notYet?: readonly string[];
  readonly draw?: DrawTask;
}

export interface ReplayedSeason {
  readonly days: readonly SeededDay[];
  readonly units: UnitPreferences;
  readonly withdrawn: readonly string[];
}

function openIn(
  tasks: readonly Task[],
  spaceId: string,
  at: Date,
  withdrawn: ReadonlySet<string>,
): readonly Task[] {
  return tasks.filter(
    (task) =>
      task.garden_space_id === spaceId &&
      task.window_end.getTime() >= at.getTime() &&
      !withdrawn.has(task.id),
  );
}

function cardsInTheWeekBefore(tasks: readonly Task[], spaceId: string, at: Date): readonly Task[] {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS).getTime();
  return tasks.filter(
    (task) => task.garden_space_id === spaceId && task.created_at.getTime() > from,
  );
}

/**
 * Lists the space's tasks released in the last `RECENT_RELEASE_DAYS` that were never withdrawn or
 * superseded, answered or not.
 */
function releasedRecentlyIn(
  tasks: readonly Task[],
  spaceId: string,
  at: Date,
  withdrawn: ReadonlySet<string>,
): readonly Task[] {
  const from = addDays(at, -RECENT_RELEASE_DAYS).getTime();
  return tasks.filter(
    (task) =>
      task.garden_space_id === spaceId &&
      task.created_at.getTime() > from &&
      !withdrawn.has(task.id),
  );
}

function releasedInTheWeekBefore(tasks: readonly Task[], at: Date): number {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS).getTime();
  return releasedAgainstTheWeek(tasks.filter((task) => task.created_at.getTime() > from));
}

interface ForecastOnADay {
  readonly forecast: ForecastReading;
  readonly reach: ForecastReach;
  readonly before: ForecastDays;
}

const NO_IDS_TAKEN: ReadonlySet<string> = new Set();

const NO_NIGHTS_TAKEN_BACK: ReadonlyMap<string, CalendarDay> = new Map();

const FIRST_DAY_KEPT = calendarDay('0001-01-01');

function daysBefore(forecast: ForecastReading, date: CalendarDay): ForecastDays {
  const dayBefore = formatIsoDate(addDays(parseIsoDate(date), -1));
  return forecast.days.narrowedTo(FIRST_DAY_KEPT, dayBefore);
}

function reachOn(forecast: ForecastReading, date: CalendarDay): ForecastReach {
  const lastRow = forecast.days.lastDateHeld();
  return lastRow !== undefined && date <= lastRow ? 'reaches_today' : 'stops_short_of_today';
}

/**
 * Gives the forecast as it reads on a day, cut to `FORECAST_HORIZON_DAYS`: the source answers
 * sixteen days, but past about a week the spread stops growing and the extra days are climatology
 * rather than this year's weather. A day can be missing from the forecast, so the horizon is a span
 * of days and never a count of rows.
 */
function forecastFrom(forecast: ForecastReading, date: CalendarDay): ForecastOnADay {
  const reach = reachOn(forecast, date);
  const recent_rain = recentRainAsOf(forecast, date);
  const before = daysBefore(forecast, date);
  if (forecast.days.on(date) === undefined) {
    return {
      forecast: { ...forecast, recent_rain, days: forecast.days.narrowedTo(date, date) },
      reach,
      before,
    };
  }
  const last = formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
  return {
    forecast: { ...forecast, recent_rain, days: forecast.days.narrowedTo(date, last) },
    reach,
    before,
  };
}

function planningDays(
  climate: ClimateCell,
  spaces: readonly GardenSpace[],
  forecast: ForecastReading,
  from: CalendarDay,
): readonly CalendarDay[] {
  const lastRow = forecast.days.lastDateHeld();
  if (lastRow === undefined) return [];
  const start = parseIsoDate(from);
  const seasonEnd = latestSeasonEnd(climate, spaces, start.getUTCFullYear());
  const forecastEnd = parseIsoDate(lastRow);
  const end = seasonEnd.getTime() > forecastEnd.getTime() ? seasonEnd : forecastEnd;

  const dates: CalendarDay[] = [];
  for (let at = start; at.getTime() <= end.getTime(); at = addDays(at, 1)) {
    dates.push(formatIsoDate(at));
  }
  return dates;
}

function carriedTasks(
  days: readonly SeededDay[],
  units: UnitPreferences,
  draw: DrawTask,
): readonly Task[] {
  const tasks: Task[] = [];
  for (const day of days) {
    const at = parseIsoDate(day.date);
    for (const candidate of [...day.released, ...day.withdrawn]) {
      tasks.push(draw(candidate, at, units));
    }
  }
  return tasks;
}

function unitsFor(spaces: readonly GardenSpace[]): UnitPreferences {
  const first = spaces[0];
  if (first === undefined) throw new Error('A season needs at least one garden space.');
  return defaultUnitPreferences(first.location.country);
}

function eventsOfADay(day: SeededDay): readonly HeldEvent[] {
  const released = [...day.released, ...day.withdrawn].map((candidate): HeldEvent => ({
    keys: heldKeysOf(candidate, candidate.family),
    outcome: 'released',
  }));
  return [...released, { keys: day.heldByBudget, outcome: 'held' }];
}

function heldOver(days: readonly SeededDay[]): HeldSince {
  return days.reduce<HeldSince>(
    (held, day) => heldAfter(held, eventsOfADay(day), day.date),
    NOTHING_HELD,
  );
}

function stillHeld(events: readonly HeldEvent[], held: HeldSince): readonly string[] {
  return events.flatMap((event) =>
    event.outcome === 'held' ? event.keys.filter((key) => held.has(key)) : [],
  );
}

function speakableHolds(held: readonly HeldCandidate[]): readonly HeldNote[] {
  return held.flatMap((entry) =>
    entry.note === null ? [] : [{ planting_id: entry.planting_id, reason: entry.note }],
  );
}

interface Replay {
  readonly input: SeasonInput;
  readonly autumn: SeasonWeather;
  readonly units: UnitPreferences;
  readonly draw: DrawTask;
  readonly minutesAWeek: number | null;
  readonly ledger: Task[];
  readonly answered: ReadonlySet<string>;
  readonly notYet: ReadonlySet<string>;
  readonly withdrawn: Set<string>;
  readonly takenBack: string[];
  readonly takenBackToday: ReadonlyMap<string, CalendarDay>;
  held: HeldSince;
}

function minutesAWeekFor(input: SeasonInput): number | null {
  const investment = input.timeInvestment ?? null;
  return investment === null ? null : minutesAWeekOf(investment);
}

function autumnOf(input: SeasonInput): SeasonWeather {
  return {
    climate: input.climate,
    weather: input.forecast.days,
    forecastFrom: input.from,
    awaySince: input.awaySince ?? null,
  };
}

function saidOf(input: SeasonInput): Pick<Replay, 'answered' | 'notYet'> {
  return { answered: new Set(input.answered ?? []), notYet: new Set(input.notYet ?? []) };
}

/** Leaves out the cards taken back earlier on `from`, so a remake of one is that card again rather than a new one. */
function settledBefore(carried: readonly SeededDay[], from: CalendarDay): readonly SeededDay[] {
  return carried.map((day) => (day.date === from ? { ...day, withdrawn: [] } : day));
}

function nightsTakenBackOn(
  carried: readonly SeededDay[],
  from: CalendarDay,
): ReadonlyMap<string, CalendarDay> {
  return new Map(
    carried
      .filter((day) => day.date === from)
      .flatMap((day) => day.withdrawn)
      .map((candidate) => [candidate.id, lastUsableDate(candidate)] as const),
  );
}

function replayOf(input: SeasonInput): Replay {
  const units = unitsFor(input.spaces);
  const carried = settledBefore(input.carried ?? [], input.from);
  const draw = input.draw ?? synthesiseMonthFirst;
  return {
    input,
    autumn: autumnOf(input),
    units,
    draw,
    minutesAWeek: minutesAWeekFor(input),
    ledger: [...carriedTasks(carried, units, draw)],
    ...saidOf(input),
    withdrawn: new Set(carried.flatMap((day) => day.withdrawn.map((candidate) => candidate.id))),
    takenBack: [],
    takenBackToday: nightsTakenBackOn(input.carried ?? [], input.from),
    held: heldOver(carried),
  };
}

function carriedOn(replay: Replay, date: CalendarDay): readonly SeededDay[] {
  return (replay.input.carried ?? []).filter((day) => day.date === date);
}

function shownOn(replay: Replay, date: CalendarDay): ReadonlySet<string> {
  return new Set(
    carriedOn(replay, date).flatMap((day) => day.released.map((candidate) => candidate.id)),
  );
}

interface DayOfTheReplay {
  readonly date: CalendarDay;
  readonly weather: ForecastOnADay;
}

function dayInputFor(replay: Replay, space: GardenSpace, day: DayOfTheReplay): DayInput {
  const { input, ledger, withdrawn } = replay;
  const { date, weather } = day;
  const at = parseIsoDate(date);
  return {
    at,
    today: date,
    units: replay.units,
    draw: replay.draw,
    space: settledSpace(space, input.crops, replay.autumn, date),
    crops: input.crops,
    climate: input.climate,
    forecast: weather.forecast,
    forecastReach: weather.reach,
    sensorRainDays: input.sensorRainDays ?? [],
    weatherBefore: { days: weather.before, rows: 'as_issued' },
    minutesAWeek: replay.minutesAWeek,
    openTasks: openIn(ledger, space.id, at, withdrawn),
    recentlyReleased: releasedRecentlyIn(ledger, space.id, at, withdrawn),
    answered: replay.answered,
    notYet: replay.notYet,
    unanswered: [],
    toldTooLate: plantingsToldTooLate(ledger),
    releasedThisWeek: releasedInTheWeekBefore(ledger, at),
    cardsThisWeek: cardsInTheWeekBefore(ledger, space.id, at),
    heldSince: replay.held,
    takenIds: new Set([...ledger.map((task) => task.id), ...replay.takenBackToday.keys()]),
    remakeable: replay.takenBackToday,
    shownToday: date > input.from ? shownOn(replay, input.from) : NO_IDS_TAKEN,
  };
}

function takenBackEarlierToday(
  carriedToday: readonly SeededDay[],
  released: readonly TaskCandidate[],
): readonly TaskCandidate[] {
  const remade = new Set(released.map((candidate) => candidate.id));
  return carriedToday
    .flatMap((day) => day.withdrawn)
    .filter((candidate) => !remade.has(candidate.id));
}

function replayedDay(replay: Replay, date: CalendarDay): SeededDay {
  const { input, ledger, withdrawn } = replay;
  const weather = forecastFrom(input.forecast, date);
  const carriedToday = carriedOn(replay, date);
  const released: TaskCandidate[] = carriedToday.flatMap((day) => day.released);
  const held: HeldNote[] = [];
  const refused: HeldEvent[] = [];
  for (const space of input.spaces) {
    const outcome = runDay(dayInputFor(replay, space, { date, weather }));
    const events = heldEventsOf(outcome.judged);
    replay.held = heldAfter(replay.held, events, date);
    refused.push(...events);
    for (const task of [...outcome.superseded, ...outcome.withdrawn]) {
      withdrawn.add(task.id);
      replay.takenBack.push(task.id);
    }
    ledger.push(...outcome.tasks);
    released.push(...outcome.released);
    held.push(...speakableHolds(outcome.held));
  }
  const heldByBudget = [...new Set(stillHeld(refused, replay.held))];
  return {
    date,
    released,
    held,
    heldByBudget,
    withdrawn: takenBackEarlierToday(carriedToday, released),
  };
}

/**
 * Replays a season one day at a time.
 *
 * @param input - Its `from` is stated rather than read off the first forecast row, because a day
 * the source answered short for is dropped. Its `draw` defaults to a drawing that throws on prose
 * it cannot render, so seeding fails loudly, while the phone passes one that cannot throw.
 */
export function replaySeason(input: SeasonInput): ReplayedSeason {
  const replay = replayOf(input);
  const days = planningDays(input.climate, input.spaces, input.forecast, input.from).map((date) =>
    replayedDay(replay, date),
  );
  return {
    days: days.map((day) => partitioned(day, replay.withdrawn)),
    units: replay.units,
    withdrawn: replay.takenBack,
  };
}

function partitioned(day: SeededDay, withdrawn: ReadonlySet<string>): SeededDay {
  if (!day.released.some((candidate) => withdrawn.has(candidate.id))) return day;
  return {
    ...day,
    released: day.released.filter((candidate) => !withdrawn.has(candidate.id)),
    withdrawn: [
      ...day.withdrawn,
      ...day.released.filter((candidate) => withdrawn.has(candidate.id)),
    ],
  };
}

export interface DayInput extends Omit<GenerationContext, 'otherSpaces' | 'releasedToday'> {
  readonly draw?: DrawTask;
  readonly takenIds?: ReadonlySet<string>;
  readonly shownToday?: ReadonlySet<string>;
  readonly remakeable?: ReadonlyMap<string, CalendarDay>;
}

export interface DayOutcome {
  readonly released: readonly TaskCandidate[];
  readonly tasks: readonly Task[];
  readonly held: readonly HeldCandidate[];
  readonly judged: readonly JudgedCandidate[];
  readonly superseded: readonly Task[];
  readonly withdrawn: readonly Task[];
}

/** Lists the open cards a later day's replay may still swap or take off, which leaves out answered cards and cards already shown on the day the replay starts. */
function unsettledIn(input: DayInput): readonly Task[] {
  return input.openTasks.filter(
    (task) =>
      !input.answered.has(task.id) &&
      !(input.shownToday ?? NO_IDS_TAKEN).has(task.id) &&
      !frostNightHasGone(task, input.today),
  );
}

/**
 * Gives a card whose id is already taken the night it is for, then a count, until the id is free.
 * An id taken by a card withdrawn earlier today for the same night is free: the card is that one, made again.
 */
function freeIdFor(
  candidate: TaskCandidate,
  taken: ReadonlySet<string>,
  remakeable: ReadonlyMap<string, CalendarDay>,
): string {
  const night = lastUsableDate(candidate);
  const isFree = (id: string): boolean => !taken.has(id) || remakeable.get(id) === night;
  if (isFree(candidate.id)) return candidate.id;
  const nightly = `${candidate.id}:${night}`;
  let id = nightly;
  for (let repeat = 1; !isFree(id); repeat += 1) id = `${nightly}:${String(repeat)}`;
  return id;
}

function keptApartFromTakenIds(
  candidates: readonly TaskCandidate[],
  takenIds: ReadonlySet<string>,
  remakeable: ReadonlyMap<string, CalendarDay>,
): readonly TaskCandidate[] {
  const taken = new Set(takenIds);
  const stillRemakeable = new Map(remakeable);
  return candidates.map((candidate) => {
    const id = freeIdFor(candidate, taken, stillRemakeable);
    stillRemakeable.delete(id);
    taken.add(id);
    return id === candidate.id ? candidate : { ...candidate, id };
  });
}

export function runDay(input: DayInput): DayOutcome {
  const { candidates, held } = generateCandidates({ ...input, releasedToday: 0 });
  const unsettled = unsettledIn(input);
  const proposed = supersededWeatherTasks(input.space, unsettled, candidates, input.forecast);
  const withdrawn = theDayCanBeJudged(input.forecast, input.today)
    ? unjustifiedWeatherTasks(input.space, unsettled, candidates, input.forecast, input.today)
    : [];
  const retired = new Set(proposed.map((task) => task.id));
  const context = {
    ...input,
    releasedToday: 0,
    openTasks: input.openTasks.filter((task) => !retired.has(task.id)),
  };
  const { validated: proposedToRelease, judged } = validateCandidates(
    context,
    candidates,
    proposed,
  );
  const validated = keptApartFromTakenIds(
    proposedToRelease,
    input.takenIds ?? NO_IDS_TAKEN,
    input.remakeable ?? NO_NIGHTS_TAKEN_BACK,
  );
  return {
    released: validated,
    tasks: validated.map((candidate) =>
      (input.draw ?? synthesiseMonthFirst)(candidate, input.at, input.units),
    ),
    held,
    judged,
    superseded: supersessionsHonoured(input.space, proposed, proposedToRelease),
    withdrawn,
  };
}
