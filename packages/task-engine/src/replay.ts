import {
  addDays,
  type CalendarDay,
  type ClimateCell,
  defaultUnitPreferences,
  FORECAST_HORIZON_DAYS,
  type ForecastReading,
  formatIsoDate,
  type GardenSpace,
  type HeldNote,
  type JudgedCandidate,
  minutesAWeekOf,
  parseIsoDate,
  type Task,
  type TaskCandidate,
  type TimeInvestment,
  type UnitPreferences,
  WEEKLY_RELEASE_WINDOW_DAYS,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import type { ForecastReach } from './context.js';
import { generateCandidates, type HeldCandidate } from './generate.js';
import { settledSpace } from './end.js';
import {
  frostNightHasGone,
  supersededWeatherTasks,
  supersessionsHonoured,
} from './weather-supersession.js';
import { theDayCanBeJudged, unjustifiedWeatherTasks } from './withdrawal.js';
import { endOfTheGrowingSeason } from './frost-anchor.js';
import { synthesise } from './synthesise.js';
import { validateCandidates } from './validate.js';

export interface SeededDay {
  readonly date: CalendarDay;
  readonly released: readonly TaskCandidate[];
  readonly held: readonly HeldNote[];
  readonly withdrawn: readonly TaskCandidate[];
}

// Decision 0002: the phone passes a drawing that cannot throw, seeding takes the default that can.
export type DrawTask = (candidate: TaskCandidate, createdAt: Date, units: UnitPreferences) => Task;

export interface SeasonInput {
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  readonly forecast: ForecastReading;
  /** Stated, not read off the first forecast row: Open-Meteo drops a day it answered short for. */
  readonly from: CalendarDay;
  readonly timeInvestment?: TimeInvestment | null;
  readonly carried?: readonly SeededDay[];
  readonly answered?: readonly string[];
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

function releasedInTheWeekBefore(tasks: readonly Task[], at: Date): number {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS).getTime();
  return tasks.filter((task) => task.created_at.getTime() > from).length;
}

interface ForecastOnADay {
  readonly forecast: ForecastReading;
  readonly reach: ForecastReach;
}

function reachOn(forecast: ForecastReading, date: CalendarDay): ForecastReach {
  const lastRow = forecast.days.lastDateHeld();
  return lastRow !== undefined && date <= lastRow ? 'reaches_today' : 'stops_short_of_today';
}

// Open-Meteo can leave a day out, so the horizon is a span of days and never a count of rows.
function forecastFrom(forecast: ForecastReading, date: CalendarDay): ForecastOnADay {
  const reach = reachOn(forecast, date);
  if (forecast.days.on(date) === undefined) {
    return { forecast: { ...forecast, days: forecast.days.narrowedTo(date, date) }, reach };
  }
  const last = formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
  return { forecast: { ...forecast, days: forecast.days.narrowedTo(date, last) }, reach };
}

function planningDays(
  climate: ClimateCell,
  forecast: ForecastReading,
  from: CalendarDay,
): readonly CalendarDay[] {
  const lastRow = forecast.days.lastDateHeld();
  if (lastRow === undefined) return [];
  const start = parseIsoDate(from);
  const seasonEnd = endOfTheGrowingSeason(climate, start.getUTCFullYear());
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

function speakableHolds(held: readonly HeldCandidate[]): readonly HeldNote[] {
  return held.flatMap((entry) =>
    entry.note === null ? [] : [{ planting_id: entry.planting_id, reason: entry.note }],
  );
}

export function replaySeason(input: SeasonInput): ReplayedSeason {
  const units = unitsFor(input.spaces);
  const investment = input.timeInvestment ?? null;
  const minutesAWeek = investment === null ? null : minutesAWeekOf(investment);
  const carried = input.carried ?? [];
  const draw = input.draw ?? synthesise;
  const ledger: Task[] = [...carriedTasks(carried, units, draw)];
  const answered = new Set(input.answered ?? []);
  const days: SeededDay[] = [];
  const withdrawn = new Set<string>(
    carried.flatMap((day) => day.withdrawn.map((candidate) => candidate.id)),
  );
  const takenBack: string[] = [];

  for (const date of planningDays(input.climate, input.forecast, input.from)) {
    const at = parseIsoDate(date);
    const weather = forecastFrom(input.forecast, date);
    const released: TaskCandidate[] = [];
    const held: HeldNote[] = [];
    for (const space of input.spaces) {
      const outcome = runDay({
        at,
        today: date,
        units,
        draw,
        space: settledSpace(space, input.crops, input.climate, date),
        crops: input.crops,
        climate: input.climate,
        forecast: weather.forecast,
        forecastReach: weather.reach,
        minutesAWeek,
        openTasks: openIn(ledger, space.id, at, withdrawn),
        answered,
        unanswered: [],
        releasedThisWeek: releasedInTheWeekBefore(ledger, at),
      });
      for (const task of [...outcome.superseded, ...outcome.withdrawn]) {
        withdrawn.add(task.id);
        takenBack.push(task.id);
      }
      ledger.push(...outcome.tasks);
      released.push(...outcome.released);
      held.push(...speakableHolds(outcome.held));
    }
    days.push({ date, released, held, withdrawn: [] });
  }

  return { days: days.map((day) => partitioned(day, withdrawn)), units, withdrawn: takenBack };
}

function partitioned(day: SeededDay, withdrawn: ReadonlySet<string>): SeededDay {
  if (!day.released.some((candidate) => withdrawn.has(candidate.id))) return day;
  return {
    ...day,
    released: day.released.filter((candidate) => !withdrawn.has(candidate.id)),
    withdrawn: day.released.filter((candidate) => withdrawn.has(candidate.id)),
  };
}

export interface DayInput {
  readonly at: Date;
  readonly today: CalendarDay;
  readonly units: UnitPreferences;
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  readonly forecast: ForecastReading;
  readonly forecastReach: ForecastReach;
  readonly minutesAWeek: number | null;
  readonly openTasks: readonly Task[];
  readonly answered: ReadonlySet<string>;
  readonly unanswered: readonly Task[];
  readonly releasedThisWeek: number;
  readonly draw?: DrawTask;
}

export interface DayOutcome {
  readonly released: readonly TaskCandidate[];
  readonly tasks: readonly Task[];
  readonly held: readonly HeldCandidate[];
  readonly judged: readonly JudgedCandidate[];
  readonly superseded: readonly Task[];
  readonly withdrawn: readonly Task[];
}

function unsettledIn(input: DayInput): readonly Task[] {
  return input.openTasks.filter(
    (task) => !input.answered.has(task.id) && !frostNightHasGone(task, input.today),
  );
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
  const { validated, judged } = validateCandidates(context, candidates, proposed);
  return {
    released: validated,
    tasks: validated.map((candidate) =>
      (input.draw ?? synthesise)(candidate, input.at, input.units),
    ),
    held,
    judged,
    superseded: supersessionsHonoured(input.space, proposed, validated),
    withdrawn,
  };
}
