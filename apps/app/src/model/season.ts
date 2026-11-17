import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  ClimateCell,
  Forecast,
  ForecastDay,
  GardenSpace,
  TaskCandidate,
  TimeInvestment,
} from '@trellis/domain';
import type { SeededDay } from '@trellis/task-engine';

import { completions, type AnswerLog } from './answer-log';
import { wireCard, type AnsweredCards } from './answered-cards';
import { calendarDayOfYear } from './calendar';
import type { WireCandidate, WireReplan, WireSeededDay, WireSeededSeason } from './wire-season';

export type Spaces = readonly [GardenSpace, ...GardenSpace[]];

export interface Season {
  readonly spaces: Spaces;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  readonly timeInvestment: TimeInvestment | null;
  readonly replan: WireReplan | null;
  readonly days: readonly SeededDay[];
}

function reviveCandidate(wire: WireCandidate): TaskCandidate {
  return {
    ...wire,
    window_start: new Date(wire.window_start),
    window_end: new Date(wire.window_end),
  };
}

function reviveDay(wire: WireSeededDay): SeededDay {
  return {
    date: wire.date,
    released: wire.released.map(reviveCandidate),
    held: wire.held,
    heldByBudget: wire.heldByBudget,
    withdrawn: wire.withdrawn.map(reviveCandidate),
  };
}

function spacesOf(wire: WireSeededSeason): Spaces {
  const [first, ...rest] = wire.spaces;
  if (first === undefined) throw new Error('A season names no garden space.');
  return [first, ...rest];
}

export function candidatesById(season: Season): ReadonlyMap<string, TaskCandidate> {
  const byId = new Map<string, TaskCandidate>();
  for (const day of season.days) {
    for (const candidate of day.released) byId.set(candidate.id, candidate);
  }
  return byId;
}

/**
 * Collects what `behind` finds on the card of each standing Done. A Done whose card the season no
 * longer releases finds nothing.
 */
export function fromCompletions<Found>(
  season: Season,
  log: AnswerLog,
  behind: (card: TaskCandidate, doneOn: CalendarDay) => Found | null,
): readonly Found[] {
  const byId = candidatesById(season);
  const found: Found[] = [];
  for (const completion of completions(log)) {
    const card = byId.get(completion.taskId);
    const one = card === undefined ? null : behind(card, completion.effectiveOn);
    if (one !== null) found.push(one);
  }
  return found;
}

export function cardsOf(season: Season, taskIds: readonly string[]): AnsweredCards {
  const byId = candidatesById(season);
  return Object.fromEntries(
    taskIds.flatMap((id) => {
      const card = byId.get(id);
      return card === undefined ? [] : [[id, wireCard(card)] as const];
    }),
  );
}

export function spaceIn(season: Season, spaceId: string): GardenSpace | null {
  return season.spaces.find((space) => space.id === spaceId) ?? null;
}

export function seasonFromWire(wire: WireSeededSeason): Season {
  return {
    spaces: spacesOf(wire),
    crops: new Map(Object.entries(wire.crops)),
    climate: wire.climate,
    climateWarning: wire.climateWarning,
    forecast: wire.forecast,
    timeInvestment: wire.timeInvestment,
    replan: wire.replan,
    days: wire.days.map(reviveDay),
  };
}

export function dayOf(season: Season, date: CalendarDay): SeededDay | null {
  return season.days.find((day) => day.date === date) ?? null;
}

export function weatherOf(season: Season, date: CalendarDay): ForecastDay | null {
  return season.forecast.days.find((day) => day.date === date) ?? null;
}

export type JobPlace = Pick<TaskCandidate, 'garden_space_id'>;

export function placeOf(season: Season, job: JobPlace): string | null {
  return spaceIn(season, job.garden_space_id)?.name ?? null;
}

export function lastForecastDateBy(season: Season, date: CalendarDay): CalendarDay | null {
  return season.forecast.days.findLast((day) => day.date <= date)?.date ?? null;
}

export interface SeasonPosition {
  readonly daysLeft: number;
}

export function seasonPosition(season: Season, date: CalendarDay): SeasonPosition {
  const climate = season.climate;
  const whole = climate.growing_season_days;
  const today = calendarDayOfYear(date);
  if (today === null) return { daysLeft: whole };
  const toFrost = climate.first_autumn_frost.p50_day_of_year - today;
  return { daysLeft: Math.min(Math.max(toFrost, 0), whole) };
}
