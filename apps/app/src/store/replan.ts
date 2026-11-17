import type { CropRecord } from '@trellis/crop-schema/pure';
import { type CalendarDay, readForecast, wholeSensorDays, withSensorDays } from '@trellis/domain';
import type {
  Forecast,
  ForecastDay,
  GardenSpace,
  SensorRainDay,
  TaskCandidate,
} from '@trellis/domain';
import { replaySeason, type SeededDay, stageLookedAtBy } from '@trellis/task-engine';

import { jobKey } from '../model/job-key';
import { drawn } from '../model/drawn';
import { seasonFromWire } from '../model/season';
import { trimmedSeason } from './trim';
import type {
  WireCandidate,
  WireReplanAdded,
  WireSeededDay,
  WireSeededSeason,
} from '../model/wire-season';

export interface ReplanInput {
  readonly wire: WireSeededSeason;
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly forecast: Forecast;
  readonly today: CalendarDay;
  readonly awaySince?: CalendarDay | null;
  readonly answered: ReadonlySet<string>;
  readonly sensorDays: readonly SensorRainDay[];
}

interface Placement {
  readonly date: CalendarDay;
  readonly windowStart: string;
  readonly windowEnd: string;
}

function placementsFrom(
  days: readonly WireSeededDay[],
  today: CalendarDay,
): ReadonlyMap<string, Placement> {
  const found = new Map<string, Placement>();
  for (const day of days) {
    if (day.date < today) continue;
    for (const candidate of day.released) {
      const key = jobKey(candidate);
      if (found.has(key)) continue;
      found.set(key, {
        date: day.date,
        windowStart: candidate.window_start,
        windowEnd: candidate.window_end,
      });
    }
  }
  return found;
}

function movedJobsBetween(
  before: readonly WireSeededDay[],
  after: readonly WireSeededDay[],
  today: CalendarDay,
): number {
  const now = placementsFrom(after, today);
  let moved = 0;
  for (const [key, was] of placementsFrom(before, today)) {
    const is = now.get(key);
    if (is === undefined || !samePlacement(was, is)) moved += 1;
  }
  return moved;
}

function samePlacement(was: Placement, is: Placement): boolean {
  return (
    was.date === is.date && was.windowStart === is.windowStart && was.windowEnd === is.windowEnd
  );
}

function fromToday(forecast: Forecast, today: CalendarDay): Forecast {
  return { ...forecast, days: forecast.days.filter((day) => day.date >= today) };
}

export function forecastCarriesARebuild(forecast: Forecast, today: CalendarDay): boolean {
  return forecast.days.some((day) => day.date >= today);
}

function splicedForecast(stored: Forecast, ahead: Forecast, today: CalendarDay): Forecast {
  const behind: readonly ForecastDay[] = stored.days.filter((day) => day.date < today);
  return { ...ahead, days: [...behind, ...ahead.days] };
}

function withoutTheCardsTakenBack(
  days: readonly WireSeededDay[],
  takenBack: readonly string[],
  answered: ReadonlySet<string>,
): readonly WireSeededDay[] {
  const gone = new Set(takenBack.filter((id) => !answered.has(id)));
  if (gone.size === 0) return days;
  return days.map((day) => {
    const moved = day.released.filter((candidate) => gone.has(candidate.id));
    if (moved.length === 0) return day;
    return {
      ...day,
      released: day.released.filter((candidate) => !gone.has(candidate.id)),
      withdrawn: [...day.withdrawn, ...moved],
    };
  });
}

interface HeldSubjects {
  readonly spaces: ReadonlySet<string>;
  readonly plantings: ReadonlySet<string>;
}

function heldSubjects(spaces: readonly GardenSpace[]): HeldSubjects {
  return {
    spaces: new Set(spaces.map((space) => space.id)),
    plantings: new Set(spaces.flatMap((space) => space.plantings.map((planting) => planting.id))),
  };
}

function stillInTheGarden(candidate: WireCandidate, held: HeldSubjects): boolean {
  if (!held.spaces.has(candidate.garden_space_id)) return false;
  return candidate.planting_id === null || held.plantings.has(candidate.planting_id);
}

function withoutWorkForWhatIsGone(
  days: readonly WireSeededDay[],
  spaces: readonly GardenSpace[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
): readonly WireSeededDay[] {
  const held = heldSubjects(spaces);
  const kept = days.map((day) => {
    if (day.date >= today) return day;
    const stands = (candidate: WireCandidate): boolean =>
      answered.has(candidate.id) || stillInTheGarden(candidate, held);
    const released = day.released.filter(stands);
    const withdrawn = day.withdrawn.filter(stands);
    return released.length === day.released.length && withdrawn.length === day.withdrawn.length
      ? day
      : { ...day, released, withdrawn };
  });
  return kept.every((day, at) => day === days[at]) ? days : kept;
}

function standingWeatherCards(
  days: readonly SeededDay[],
  spaces: readonly GardenSpace[],
  today: CalendarDay,
): readonly SeededDay[] {
  const held = heldSubjects(spaces);
  const stands = (candidate: TaskCandidate): boolean =>
    candidate.weather_dependent && stillInTheGarden(toWire(candidate), held);
  return days
    .filter((day) => day.date === today)
    .map((day) => ({
      ...day,
      released: day.released.filter(stands),
      held: [],
      heldByBudget: [],
      withdrawn: [],
    }));
}

function withTheCardsTakenBackToday(
  days: readonly WireSeededDay[],
  before: readonly WireSeededDay[],
  spaces: readonly GardenSpace[],
  today: CalendarDay,
): readonly WireSeededDay[] {
  const held = heldSubjects(spaces);
  const remade = new Set(
    days
      .filter((day) => day.date === today)
      .flatMap((day) => [...day.released, ...day.withdrawn].map((candidate) => candidate.id)),
  );
  const kept = before
    .filter((day) => day.date === today)
    .flatMap((day) => day.withdrawn)
    .filter(
      (candidate) =>
        candidate.weather_dependent &&
        !remade.has(candidate.id) &&
        stillInTheGarden(candidate, held),
    );
  if (kept.length === 0) return days;
  return days.map((day) =>
    day.date === today ? { ...day, withdrawn: [...day.withdrawn, ...kept] } : day,
  );
}

function toWire(candidate: TaskCandidate): WireCandidate {
  return {
    ...candidate,
    window_start: candidate.window_start.toISOString(),
    window_end: candidate.window_end.toISOString(),
  };
}

export interface GrownGardenInput extends ReplanInput {
  readonly added: WireReplanAdded;
}

interface Rebuilt {
  readonly wire: WireSeededSeason;
  readonly movedJobs: number;
}

function withoutRebuilding(input: ReplanInput): WireSeededSeason {
  return { ...input.wire, spaces: input.spaces, crops: Object.fromEntries(input.crops) };
}

function stillSownIn(spaces: readonly GardenSpace[]): ReadonlySet<string> {
  return new Set(
    spaces.flatMap((space) =>
      space.plantings
        .filter((planting) => planting.current_stage_key === 'sown')
        .map((planting) => planting.id),
    ),
  );
}

function notUpYetOnThisPhone(
  days: readonly WireSeededDay[],
  spaces: readonly GardenSpace[],
  answered: ReadonlySet<string>,
): readonly string[] {
  const sown = stillSownIn(spaces);
  return days
    .flatMap((day) => day.released)
    .filter(
      (candidate) =>
        answered.has(candidate.id) &&
        stageLookedAtBy(candidate.template_id) === 'germinated' &&
        candidate.planting_id !== null &&
        sown.has(candidate.planting_id),
    )
    .map((candidate) => candidate.id);
}

function rebuiltSeason(input: ReplanInput): Rebuilt | null {
  const { wire, today } = input;
  if (!forecastCarriesARebuild(input.forecast, today)) return null;
  const ahead = fromToday(input.forecast, today);
  const kept = withoutWorkForWhatIsGone(wire.days, input.spaces, today, input.answered);
  const before = kept.filter((day) => day.date < today);
  const carriedDays = seasonFromWire({ ...wire, days: kept }).days;
  const carried = [
    ...carriedDays.filter((day) => day.date < today),
    ...standingWeatherCards(carriedDays, input.spaces, today),
  ];
  const forecast = splicedForecast(wire.forecast, ahead, today);

  const replayed = replaySeason({
    spaces: input.spaces,
    crops: input.crops,
    climate: wire.climate,
    forecast: withSensorDays(readForecast(forecast), input.sensorDays),
    sensorRainDays: wholeSensorDays(input.sensorDays).map((row) => row.date),
    from: today,
    awaySince: input.awaySince ?? null,
    timeInvestment: wire.timeInvestment,
    carried,
    answered: [...input.answered],
    notYet: notUpYetOnThisPhone(kept, input.spaces, input.answered),
    draw: drawn,
  });

  const rebuilt: readonly WireSeededDay[] = withoutTheCardsTakenBack(
    [
      ...before,
      ...replayed.days.map((day) => ({
        date: day.date,
        released: day.released.map(toWire),
        held: day.held,
        heldByBudget: day.heldByBudget,
        withdrawn: day.withdrawn.map(toWire),
      })),
    ],
    replayed.withdrawn,
    input.answered,
  );
  const days = withTheCardsTakenBackToday(rebuilt, kept, input.spaces, today);

  return {
    wire: trimmedSeason({
      wire: {
        ...wire,
        spaces: input.spaces,
        crops: Object.fromEntries(input.crops),
        forecast,
        days,
      },
      today,
      answered: input.answered,
    }),
    movedJobs: movedJobsBetween(wire.days, days, today),
  };
}

export function replannedSeason(input: GrownGardenInput): WireSeededSeason {
  const rebuilt = rebuiltSeason(input);
  if (rebuilt === null) return withoutRebuilding(input);
  return {
    ...rebuilt.wire,
    replan: { saidOn: null, movedJobs: rebuilt.movedJobs, added: input.added },
  };
}

function quietlyRebuilt(input: ReplanInput): WireSeededSeason {
  const rebuilt = rebuiltSeason(input);
  return rebuilt === null
    ? withoutRebuilding(input)
    : { ...rebuilt.wire, replan: input.wire.replan };
}

export function retimedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function reclimatedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function relocatedSeason(input: ReplanInput): WireSeededSeason {
  const rebuilt = rebuiltSeason(input);
  if (rebuilt === null) return withoutRebuilding(input);
  return {
    ...rebuilt.wire,
    replan: { saidOn: null, movedJobs: rebuilt.movedJobs, added: { noun: 'city', count: 1 } },
  };
}

export function resownSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function sownAgainSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function restockedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function reforecastSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function restagedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function reworkedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function resettledSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function rewateredSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function reshadedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function repickedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function endedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function broughtBackSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function correctedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function removedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function restedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function refittedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function recontainedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

export function takenBackSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}
