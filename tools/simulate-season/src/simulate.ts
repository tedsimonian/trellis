import {
  addDays,
  type CalendarDay,
  type ClimateCell,
  DAYS_PER_WEEK,
  differenceInDays,
  type Forecast,
  formatIsoDate,
  type GardenSpace,
  type JudgedCandidate,
  lastUsableDate,
  minutesAWeekForTimeBudgetChoice,
  parseIsoDate,
  positiveInt,
  type PositiveInt,
  readForecast,
  type StageKey,
  type SupplyKind,
  type Task,
  type TaskFamily,
  type UnitPreferences,
  type WeeklyTimeBudget,
  withSupplyMark,
  MILLISECONDS_PER_DAY,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  confirmationOpportunityDays,
  contextFromLedger,
  forecastOnADay,
  plantingAfterAcquiring,
  plantingAfterCompletedTask,
  plantingAfterSowing,
  plantingAfterHarvest,
  hardeningRunShownOn,
  plantingAfterHardeningDay,
  plantingOnARunOf,
  plantingAfterObservation,
  plantingAfterOneTimeJob,
  plantingAfterShading,
  plantingAfterWatering,
  plantingIdsWateredBy,
  plantingsCoveredBy,
  plantingsHardeningOff,
  runDay,
  heldAfter,
  heldEventsOf,
  NOTHING_HELD,
  type HeldSince,
  settledSpace,
  spaceAfterSuccessionSowing,
  stageObservedBy,
  supplyAcquiredBy,
  type DayInput,
  type DayOutcome,
  type ForecastOnADay,
  type HeldCandidate,
  type LedgerCard,
  type LedgerStanding,
} from '@trellis/task-engine';

import { dayOffset, skipsForTheWeekend, willDo, type BehaviourName } from './behaviour.js';

export type { BehaviourName };

export type Outcome = 'completed' | 'expired' | 'superseded' | 'withdrawn';

export interface Resolution {
  readonly task: Task;
  readonly family: TaskFamily;
  readonly ruleId: string | null;
  readonly releasedOn: CalendarDay;
  readonly outcome: Outcome | null;
  readonly actor: 'user' | 'engine' | null;
  readonly on: string | null;
}

export interface SeasonSimulation {
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  readonly recording: Forecast;
  readonly units: UnitPreferences;
  readonly timeBudget: WeeklyTimeBudget | null;
  readonly behaviour: BehaviourName;
  readonly seed: string;
  readonly from?: CalendarDay | undefined;
  readonly to?: CalendarDay | undefined;
}

export interface SeasonResult {
  readonly days: readonly string[];
  readonly resolutions: readonly Resolution[];
  readonly held: readonly HeldCandidate[];
  readonly rejections: readonly { readonly family: TaskFamily; readonly reason: string }[];
  readonly candidates: number;
  readonly spaces: readonly GardenSpace[];
}

interface SeasonSoFar {
  readonly resolutions: Resolution[];
  readonly held: HeldCandidate[];
  readonly rejections: { family: TaskFamily; reason: string }[];
  candidates: number;
  heldSince: HeldSince;
}

interface SpaceOnADay {
  readonly space: GardenSpace;
  readonly at: Date;
  readonly date: CalendarDay;
  readonly weather: ForecastOnADay;
}

export function datesOf(simulation: SeasonSimulation): readonly CalendarDay[] {
  const all = simulation.recording.days.map((day) => day.date);
  const first = all[0];
  const last = all.at(-1);
  if (first === undefined || last === undefined) return [];
  const from = simulation.from ?? first;
  const to = simulation.to ?? last;
  return all.filter((date) => date >= from && date <= to);
}

const SHORTEST_WINDOW_DAYS = 1;

function windowDays(task: Task): PositiveInt {
  const span = (task.window_end.getTime() - task.window_start.getTime()) / MILLISECONDS_PER_DAY;
  return positiveInt(Math.max(SHORTEST_WINDOW_DAYS, Math.round(span)));
}

function stillOpen(resolution: Resolution, at: Date): boolean {
  return resolution.outcome === null && resolution.task.window_end.getTime() >= at.getTime();
}

const STANDING_BY_OUTCOME: Readonly<Record<Outcome, LedgerStanding>> = {
  completed: 'closed',
  expired: 'closed',
  superseded: 'taken_back',
  withdrawn: 'taken_back',
};

function ledgerOf(resolutions: readonly Resolution[]): readonly LedgerCard[] {
  return resolutions.map((resolution) => ({
    task: resolution.task,
    standing: resolution.outcome === null ? 'open' : STANDING_BY_OUTCOME[resolution.outcome],
  }));
}

function completedInWindow(
  resolutions: readonly Resolution[],
  spaceId: string,
  at: Date,
): readonly Task[] {
  return resolutions
    .filter(
      (resolution) =>
        resolution.task.garden_space_id === spaceId &&
        resolution.outcome === 'completed' &&
        resolution.task.window_end.getTime() >= at.getTime(),
    )
    .map((resolution) => resolution.task);
}

function doesItToday(simulation: SeasonSimulation, resolution: Resolution, at: Date): boolean {
  if (!willDo(simulation.behaviour, simulation.seed, resolution.task)) return false;
  const offset = dayOffset(
    simulation.behaviour,
    simulation.seed,
    resolution.task,
    windowDays(resolution.task),
  );
  const chosen = addDays(parseIsoDate(resolution.releasedOn), offset);
  if (formatIsoDate(chosen) !== formatIsoDate(at)) return false;
  return !skipsForTheWeekend(simulation.behaviour, resolution.task, at);
}

function applyAnswers(
  simulation: SeasonSimulation,
  resolutions: Resolution[],
  spaces: readonly GardenSpace[],
  when: { readonly at: Date; readonly date: CalendarDay },
): readonly GardenSpace[] {
  let grown = spaces;
  resolutions.forEach((resolution, index) => {
    if (!stillOpen(resolution, when.at)) return;
    if (!doesItToday(simulation, resolution, when.at)) return;
    resolutions[index] = { ...resolution, outcome: 'completed', actor: 'user', on: when.date };
    settleSubject(resolutions, resolution.task, when.date);
    grown = afterALook(simulation, grown, resolution.task, when.date);
    grown = afterGettingIt(simulation, grown, resolution, when.date);
    grown = afterDoingIt(simulation, grown, resolution, when.date);
    grown = afterFinishingItForGood(grown, resolution, when.date);
    grown = afterWatering(grown, resolution, when.date);
    grown = afterShading(grown, resolution);
  });
  return grown;
}

function afterWatering(
  spaces: readonly GardenSpace[],
  resolution: Resolution,
  date: CalendarDay,
): readonly GardenSpace[] {
  const wateredIds = plantingIdsWateredBy(resolution.task);
  return spaces.map((space) =>
    space.id === resolution.task.garden_space_id
      ? {
          ...space,
          plantings: space.plantings.map((one) =>
            wateredIds.includes(one.id) ? plantingAfterWatering(one, resolution.family, date) : one,
          ),
        }
      : space,
  );
}

function afterShading(
  spaces: readonly GardenSpace[],
  resolution: Resolution,
): readonly GardenSpace[] {
  const until = lastUsableDate(resolution.task);
  return onThePlantNamed(spaces, resolution, (one) =>
    plantingAfterShading(one, resolution.family, until),
  );
}

function onThePlantNamed(
  spaces: readonly GardenSpace[],
  resolution: Resolution,
  move: (planting: GardenSpace['plantings'][number]) => GardenSpace['plantings'][number],
): readonly GardenSpace[] {
  const plantingId = resolution.task.planting_id;
  if (plantingId === null) return spaces;
  return spaces.map((space) =>
    space.id === resolution.task.garden_space_id
      ? {
          ...space,
          plantings: space.plantings.map((one) => (one.id === plantingId ? move(one) : one)),
        }
      : space,
  );
}

function afterDoingIt(
  simulation: SeasonSimulation,
  spaces: readonly GardenSpace[],
  resolution: Resolution,
  date: CalendarDay,
): readonly GardenSpace[] {
  const { task } = resolution;
  if (task.planting_id === null) return spaces;
  return spaces.map((space) =>
    space.id === task.garden_space_id ? workedOn(simulation, space, resolution, date) : space,
  );
}

function cropOfTheTask(
  simulation: SeasonSimulation,
  space: GardenSpace,
  resolution: Resolution,
): CropRecord | undefined {
  const named = space.plantings.find((one) => one.id === resolution.task.planting_id);
  return named === undefined ? undefined : simulation.crops.get(named.crop_slug);
}

function workedOn(
  simulation: SeasonSimulation,
  space: GardenSpace,
  resolution: Resolution,
  date: CalendarDay,
): GardenSpace {
  if (resolution.family === 'harvest') return pickedOver(simulation, space, resolution, date);
  if (resolution.family === 'harden_off') return hardenedOver(simulation, space, resolution, date);
  const crop = cropOfTheTask(simulation, space, resolution);
  return crop === undefined ? space : settledBy(space, crop, resolution, date);
}

function hardenedOver(
  simulation: SeasonSimulation,
  space: GardenSpace,
  resolution: Resolution,
  date: CalendarDay,
): GardenSpace {
  const group = new Set(
    plantingIdsWateredBy(resolution.task).flatMap((id) => {
      const named = space.plantings.find((one) => one.id === id);
      const crop = named === undefined ? undefined : simulation.crops.get(named.crop_slug);
      return crop === undefined ? [] : plantingsHardeningOff(space, crop).map((one) => one.id);
    }),
  );
  const shown = hardeningRunShownOn(resolution.task.slot_values);
  return {
    ...space,
    plantings: space.plantings.map((one) =>
      group.has(one.id) ? plantingOnARunOf(plantingAfterHardeningDay(one, date), shown) : one,
    ),
  };
}

function pickedOver(
  simulation: SeasonSimulation,
  space: GardenSpace,
  resolution: Resolution,
  date: CalendarDay,
): GardenSpace {
  const picked = plantingIdsWateredBy(resolution.task);
  return {
    ...space,
    plantings: space.plantings.map((one) => {
      const crop = simulation.crops.get(one.crop_slug);
      return crop !== undefined && picked.includes(one.id)
        ? finishedWork(crop, one, resolution.family, date)
        : one;
    }),
  };
}

function settledBy(
  space: GardenSpace,
  crop: CropRecord,
  resolution: Resolution,
  date: CalendarDay,
): GardenSpace {
  if (resolution.family === 'sow.succession') {
    return spaceAfterSuccessionSowing(space, crop, {
      dueOn: formatIsoDate(resolution.task.window_start),
      afterPlantingId: resolution.task.planting_id ?? '',
      on: date,
    });
  }
  return {
    ...space,
    plantings: space.plantings.map((one) =>
      one.id === resolution.task.planting_id
        ? finishedWork(crop, one, resolution.family, date)
        : one,
    ),
  };
}

function finishedWork(
  crop: CropRecord,
  planting: GardenSpace['plantings'][number],
  family: TaskFamily,
  date: CalendarDay,
): GardenSpace['plantings'][number] {
  const sown = plantingAfterSowing(crop, planting, family, date);
  const moved = plantingAfterCompletedTask(crop, sown, family, date);
  return family === 'harvest' ? plantingAfterHarvest(crop, moved, 'the_usual') : moved;
}

function afterFinishingItForGood(
  spaces: readonly GardenSpace[],
  resolution: Resolution,
  date: CalendarDay,
): readonly GardenSpace[] {
  return onThePlantNamed(spaces, resolution, (one) =>
    plantingAfterOneTimeJob(one, resolution.task.template_id, date),
  );
}

function afterGettingIt(
  simulation: SeasonSimulation,
  spaces: readonly GardenSpace[],
  resolution: Resolution,
  date: CalendarDay,
): readonly GardenSpace[] {
  const supply = supplyAcquiredBy({ rule_id: resolution.ruleId ?? '' });
  if (supply === null || resolution.task.planting_id === null) return spaces;
  return spaces.map((space) =>
    space.id === resolution.task.garden_space_id
      ? stocked(simulation.crops, space, resolution.task, supply, date)
      : space,
  );
}

function stocked(
  crops: ReadonlyMap<string, CropRecord>,
  space: GardenSpace,
  task: Task,
  supply: SupplyKind,
  date: CalendarDay,
): GardenSpace {
  const covered = new Set(
    plantingsCoveredBy(space, crops, task, supply, date).map((one) => one.id),
  );
  return {
    ...space,
    plantings: space.plantings.map((planting) => {
      const crop = crops.get(planting.crop_slug);
      const marked = withSupplyMark(planting, supply, 'have_it');
      return covered.has(planting.id) && crop !== undefined
        ? plantingAfterAcquiring(crop, marked, supply, date)
        : covered.has(planting.id)
          ? marked
          : planting;
    }),
  };
}

function afterALook(
  simulation: SeasonSimulation,
  spaces: readonly GardenSpace[],
  task: Task,
  date: CalendarDay,
): readonly GardenSpace[] {
  const stageKey = stageObservedBy(task.template_id);
  if (stageKey === null || task.planting_id === null) return spaces;
  return spaces.map((space) =>
    space.id === task.garden_space_id
      ? {
          ...space,
          plantings: space.plantings.map((one) => grownIn(simulation, one, stageKey, date)),
        }
      : space,
  );
}

function grownIn(
  simulation: SeasonSimulation,
  planting: GardenSpace['plantings'][number],
  stageKey: StageKey,
  date: CalendarDay,
): GardenSpace['plantings'][number] {
  const crop = simulation.crops.get(planting.crop_slug);
  return crop === undefined ? planting : plantingAfterObservation(crop, planting, stageKey, date);
}

function settleSubject(resolutions: Resolution[], confirmation: Task, date: CalendarDay): void {
  const subject = confirmation.subject_task_id;
  if (subject === null) return;
  const index = resolutions.findIndex((resolution) => resolution.task.id === subject);
  const resolution = resolutions[index];
  if (resolution?.outcome !== null) return;
  resolutions[index] = { ...resolution, outcome: 'expired', actor: 'user', on: date };
}

function unanswered(
  resolutions: readonly Resolution[],
  spaceId: string,
  at: Date,
): readonly Task[] {
  return resolutions
    .filter(
      (resolution) =>
        resolution.task.garden_space_id === spaceId &&
        resolution.outcome === null &&
        resolution.task.window_end.getTime() < at.getTime(),
    )
    .map((resolution) => resolution.task);
}

function expireClosed(resolutions: Resolution[], at: Date, date: CalendarDay): void {
  resolutions.forEach((resolution, index) => {
    if (resolution.outcome !== null) return;
    const closed = differenceInDays(resolution.task.window_end, at);
    if (closed <= confirmationOpportunityDays(resolution.task)) return;
    resolutions[index] = { ...resolution, outcome: 'expired', actor: 'engine', on: date };
  });
}

function recordRejections(
  into: { family: TaskFamily; reason: string }[],
  judged: readonly JudgedCandidate[],
): void {
  for (const item of judged) {
    if (item.status !== 'rejected') continue;
    into.push({ family: item.candidate.family, reason: item.reason ?? 'no reason recorded' });
  }
}

function recordTakenBack(
  resolutions: Resolution[],
  taken: readonly Task[],
  outcome: Extract<Outcome, 'superseded' | 'withdrawn'>,
  date: CalendarDay,
): void {
  const retired = new Set(taken.map((task) => task.id));
  if (retired.size === 0) return;
  resolutions.forEach((resolution, index) => {
    if (resolution.outcome !== null) return;
    if (!retired.has(resolution.task.id)) return;
    resolutions[index] = { ...resolution, outcome, actor: 'engine', on: date };
  });
}

function recordReleases(into: Resolution[], outcome: DayOutcome, date: CalendarDay): void {
  for (const [index, task] of outcome.tasks.entries()) {
    into.push({
      task,
      family: outcome.released[index]?.family ?? 'observe.confirm',
      ruleId: outcome.released[index]?.rule_id ?? null,
      releasedOn: date,
      outcome: null,
      actor: null,
      on: null,
    });
  }
}

function dayInputFor(
  simulation: SeasonSimulation,
  soFar: SeasonSoFar,
  today: SpaceOnADay,
): DayInput {
  const { space, at, date, weather } = today;
  const { resolutions } = soFar;
  return {
    at,
    today: date,
    units: simulation.units,
    space,
    crops: simulation.crops,
    climate: simulation.climate,
    forecast: weather.forecast,
    forecastReach: weather.reach,
    minutesAWeek: minutesAWeekForTimeBudgetChoice(simulation.timeBudget),
    ...contextFromLedger(ledgerOf(resolutions), space.id, at),
    completedInWindow: completedInWindow(resolutions, space.id, at),
    answered: new Set(),
    unanswered: unanswered(resolutions, space.id, at),
    heldSince: soFar.heldSince,
  };
}

function simulateTheSpaceDay(
  simulation: SeasonSimulation,
  soFar: SeasonSoFar,
  today: SpaceOnADay,
): void {
  const outcome = runDay(dayInputFor(simulation, soFar, today));
  soFar.heldSince = heldAfter(soFar.heldSince, heldEventsOf(outcome.judged), today.date);
  soFar.candidates += outcome.judged.length;
  soFar.held.push(...outcome.held);
  recordRejections(soFar.rejections, outcome.judged);
  recordTakenBack(soFar.resolutions, outcome.superseded, 'superseded', today.date);
  recordTakenBack(soFar.resolutions, outcome.withdrawn, 'withdrawn', today.date);
  recordReleases(soFar.resolutions, outcome, today.date);
}

function expireAfterTheLastDay(resolutions: Resolution[], dates: readonly CalendarDay[]): void {
  const lastDate = dates.at(-1);
  if (lastDate === undefined) return;
  expireClosed(resolutions, addDays(parseIsoDate(lastDate), 1), lastDate);
}

export function simulateSeason(simulation: SeasonSimulation): SeasonResult {
  const dates = datesOf(simulation);
  const recording = readForecast(simulation.recording);
  const soFar: SeasonSoFar = {
    resolutions: [],
    held: [],
    rejections: [],
    candidates: 0,
    heldSince: NOTHING_HELD,
  };
  let spaces = simulation.spaces;
  const season = { climate: simulation.climate, weather: recording.days, awaySince: null };

  for (const date of dates) {
    const at = parseIsoDate(date);
    expireClosed(soFar.resolutions, at, date);
    spaces = spaces.map((space) =>
      settledSpace(space, simulation.crops, { ...season, forecastFrom: date }, date),
    );
    const weather = forecastOnADay(recording, date);
    for (const space of spaces)
      simulateTheSpaceDay(simulation, soFar, { space, at, date, weather });
    spaces = applyAnswers(simulation, soFar.resolutions, spaces, { at, date });
  }

  expireAfterTheLastDay(soFar.resolutions, dates);
  const { resolutions, held, rejections, candidates } = soFar;
  return { days: dates, resolutions, held, rejections, candidates, spaces };
}

export function weekOf(date: CalendarDay): CalendarDay {
  const at = parseIsoDate(date);
  const backToMonday = (at.getUTCDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
  return formatIsoDate(addDays(at, -backToMonday));
}
