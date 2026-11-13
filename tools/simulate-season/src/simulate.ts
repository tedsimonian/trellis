import {
  addDays,
  type CalendarDay,
  type ClimateCell,
  DAYS_PER_WEEK,
  differenceInDays,
  type Forecast,
  FORECAST_HORIZON_DAYS,
  type ForecastReading,
  formatIsoDate,
  type GardenSpace,
  type JudgedCandidate,
  lastUsableDate,
  minutesAWeekForBand,
  parseIsoDate,
  positiveInt,
  type PositiveInt,
  readForecast,
  type StageKey,
  type SupplyKind,
  type Task,
  type TaskFamily,
  type UnitPreferences,
  WEEKLY_RELEASE_WINDOW_DAYS,
  type WeeklyTimeBudget,
  withSupplyMark,
  MILLISECONDS_PER_DAY,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  RECENT_RELEASE_DAYS,
  confirmationOpportunityDays,
  plantingAfterAcquiring,
  plantingAfterCompletedTask,
  plantingAfterSowing,
  plantingAfterHarvest,
  HARDENING_RUN_DAYS_SLOT,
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
  plantingsToldTooLate,
  releasedAgainstTheWeek,
  type DayOutcome,
  type ForecastReach,
  type HeldCandidate,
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

export interface SeasonRun {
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

interface ForecastOnADay {
  readonly forecast: ForecastReading;
  readonly reach: ForecastReach;
}

function forecastOn(recording: ForecastReading, date: CalendarDay): ForecastOnADay {
  const lastRow = recording.days.lastDateHeld();
  const reach: ForecastReach =
    lastRow !== undefined && date <= lastRow ? 'reaches_today' : 'stops_short_of_today';
  if (recording.days.on(date) === undefined) {
    return { forecast: { ...recording, days: recording.days.narrowedTo(date, date) }, reach };
  }
  const last = formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
  return { forecast: { ...recording, days: recording.days.narrowedTo(date, last) }, reach };
}

export function datesOf(run: SeasonRun): readonly CalendarDay[] {
  const all = run.recording.days.map((day) => day.date);
  const first = all[0];
  const last = all.at(-1);
  if (first === undefined || last === undefined) return [];
  const from = run.from ?? first;
  const to = run.to ?? last;
  return all.filter((date) => date >= from && date <= to);
}

const SHORTEST_WINDOW_DAYS = 1;

function windowDays(task: Task): PositiveInt {
  const span = (task.window_end.getTime() - task.window_start.getTime()) / MILLISECONDS_PER_DAY;
  return positiveInt(Math.max(SHORTEST_WINDOW_DAYS, Math.round(span)));
}

function stillOpen(entry: Resolution, at: Date): boolean {
  return entry.outcome === null && entry.task.window_end.getTime() >= at.getTime();
}

function openIn(resolutions: readonly Resolution[], spaceId: string, at: Date): readonly Task[] {
  return resolutions
    .filter((entry) => entry.task.garden_space_id === spaceId && stillOpen(entry, at))
    .map((entry) => entry.task);
}

function completedInWindow(
  resolutions: readonly Resolution[],
  spaceId: string,
  at: Date,
): readonly Task[] {
  return resolutions
    .filter(
      (entry) =>
        entry.task.garden_space_id === spaceId &&
        entry.outcome === 'completed' &&
        entry.task.window_end.getTime() >= at.getTime(),
    )
    .map((entry) => entry.task);
}

function cardsInTheWeekBefore(
  resolutions: readonly Resolution[],
  spaceId: string,
  at: Date,
): readonly Task[] {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS).getTime();
  return resolutions
    .map((entry) => entry.task)
    .filter((task) => task.garden_space_id === spaceId && task.created_at.getTime() > from);
}

function releasedRecentlyIn(
  resolutions: readonly Resolution[],
  spaceId: string,
  at: Date,
): readonly Task[] {
  const from = addDays(at, -RECENT_RELEASE_DAYS).getTime();
  return resolutions
    .filter(
      (entry) =>
        entry.task.garden_space_id === spaceId &&
        entry.task.created_at.getTime() > from &&
        entry.outcome !== 'superseded' &&
        entry.outcome !== 'withdrawn',
    )
    .map((entry) => entry.task);
}

function releasedInTheWeekBefore(resolutions: readonly Resolution[], at: Date): number {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS).getTime();
  return releasedAgainstTheWeek(
    resolutions.map((entry) => entry.task).filter((task) => task.created_at.getTime() > from),
  );
}

function doesItToday(run: SeasonRun, entry: Resolution, at: Date): boolean {
  if (!willDo(run.behaviour, run.seed, entry.task)) return false;
  const offset = dayOffset(run.behaviour, run.seed, entry.task, windowDays(entry.task));
  const chosen = addDays(parseIsoDate(entry.releasedOn), offset);
  if (formatIsoDate(chosen) !== formatIsoDate(at)) return false;
  return !skipsForTheWeekend(run.behaviour, entry.task, at);
}

function applyAnswers(
  run: SeasonRun,
  resolutions: Resolution[],
  spaces: readonly GardenSpace[],
  when: { readonly at: Date; readonly date: CalendarDay },
): readonly GardenSpace[] {
  let grown = spaces;
  resolutions.forEach((entry, index) => {
    if (!stillOpen(entry, when.at)) return;
    if (!doesItToday(run, entry, when.at)) return;
    resolutions[index] = { ...entry, outcome: 'completed', actor: 'user', on: when.date };
    settleSubject(resolutions, entry.task, when.date);
    grown = afterALook(run, grown, entry.task, when.date);
    grown = afterGettingIt(run, grown, entry, when.date);
    grown = afterDoingIt(run, grown, entry, when.date);
    grown = afterFinishingItForGood(grown, entry, when.date);
    grown = afterWatering(grown, entry, when.date);
    grown = afterShading(grown, entry);
  });
  return grown;
}

function afterWatering(
  spaces: readonly GardenSpace[],
  entry: Resolution,
  date: CalendarDay,
): readonly GardenSpace[] {
  const wateredIds = plantingIdsWateredBy(entry.task);
  return spaces.map((space) =>
    space.id === entry.task.garden_space_id
      ? {
          ...space,
          plantings: space.plantings.map((one) =>
            wateredIds.includes(one.id) ? plantingAfterWatering(one, entry.family, date) : one,
          ),
        }
      : space,
  );
}

function afterShading(spaces: readonly GardenSpace[], entry: Resolution): readonly GardenSpace[] {
  const until = lastUsableDate(entry.task);
  return onThePlantNamed(spaces, entry, (one) => plantingAfterShading(one, entry.family, until));
}

function onThePlantNamed(
  spaces: readonly GardenSpace[],
  entry: Resolution,
  move: (planting: GardenSpace['plantings'][number]) => GardenSpace['plantings'][number],
): readonly GardenSpace[] {
  const plantingId = entry.task.planting_id;
  if (plantingId === null) return spaces;
  return spaces.map((space) =>
    space.id === entry.task.garden_space_id
      ? {
          ...space,
          plantings: space.plantings.map((one) => (one.id === plantingId ? move(one) : one)),
        }
      : space,
  );
}

function afterDoingIt(
  run: SeasonRun,
  spaces: readonly GardenSpace[],
  entry: Resolution,
  date: CalendarDay,
): readonly GardenSpace[] {
  const { task } = entry;
  if (task.planting_id === null) return spaces;
  return spaces.map((space) =>
    space.id === task.garden_space_id ? workedOn(run, space, entry, date) : space,
  );
}

function cropOfTheTask(
  run: SeasonRun,
  space: GardenSpace,
  entry: Resolution,
): CropRecord | undefined {
  const named = space.plantings.find((one) => one.id === entry.task.planting_id);
  return named === undefined ? undefined : run.crops.get(named.crop_slug);
}

function workedOn(
  run: SeasonRun,
  space: GardenSpace,
  entry: Resolution,
  date: CalendarDay,
): GardenSpace {
  if (entry.family === 'harvest') return pickedOver(run, space, entry, date);
  if (entry.family === 'harden_off') return hardenedOver(run, space, entry, date);
  const crop = cropOfTheTask(run, space, entry);
  return crop === undefined ? space : settledBy(space, crop, entry, date);
}

function hardenedOver(
  run: SeasonRun,
  space: GardenSpace,
  entry: Resolution,
  date: CalendarDay,
): GardenSpace {
  const group = new Set(
    plantingIdsWateredBy(entry.task).flatMap((id) => {
      const named = space.plantings.find((one) => one.id === id);
      const crop = named === undefined ? undefined : run.crops.get(named.crop_slug);
      return crop === undefined ? [] : plantingsHardeningOff(space, crop).map((one) => one.id);
    }),
  );
  const runDays = entry.task.slot_values[HARDENING_RUN_DAYS_SLOT];
  const kept = typeof runDays === 'number' ? runDays : null;
  return {
    ...space,
    plantings: space.plantings.map((one) =>
      group.has(one.id) ? plantingOnARunOf(plantingAfterHardeningDay(one, date), kept) : one,
    ),
  };
}

function pickedOver(
  run: SeasonRun,
  space: GardenSpace,
  entry: Resolution,
  date: CalendarDay,
): GardenSpace {
  const picked = plantingIdsWateredBy(entry.task);
  return {
    ...space,
    plantings: space.plantings.map((one) => {
      const crop = run.crops.get(one.crop_slug);
      return crop !== undefined && picked.includes(one.id)
        ? finishedWork(crop, one, entry.family, date)
        : one;
    }),
  };
}

function settledBy(
  space: GardenSpace,
  crop: CropRecord,
  entry: Resolution,
  date: CalendarDay,
): GardenSpace {
  if (entry.family === 'sow.succession') {
    return spaceAfterSuccessionSowing(space, crop, {
      dueOn: formatIsoDate(entry.task.window_start),
      afterPlantingId: entry.task.planting_id ?? '',
      on: date,
    });
  }
  return {
    ...space,
    plantings: space.plantings.map((one) =>
      one.id === entry.task.planting_id ? finishedWork(crop, one, entry.family, date) : one,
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
  entry: Resolution,
  date: CalendarDay,
): readonly GardenSpace[] {
  return onThePlantNamed(spaces, entry, (one) =>
    plantingAfterOneTimeJob(one, entry.task.template_id, date),
  );
}

function afterGettingIt(
  run: SeasonRun,
  spaces: readonly GardenSpace[],
  entry: Resolution,
  date: CalendarDay,
): readonly GardenSpace[] {
  const supply = supplyAcquiredBy({ rule_id: entry.ruleId ?? '' });
  if (supply === null || entry.task.planting_id === null) return spaces;
  return spaces.map((space) =>
    space.id === entry.task.garden_space_id
      ? stocked(run.crops, space, entry.task, supply, date)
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
  run: SeasonRun,
  spaces: readonly GardenSpace[],
  task: Task,
  date: CalendarDay,
): readonly GardenSpace[] {
  const stageKey = stageObservedBy(task.template_id);
  if (stageKey === null || task.planting_id === null) return spaces;
  return spaces.map((space) =>
    space.id === task.garden_space_id
      ? { ...space, plantings: space.plantings.map((one) => grownIn(run, one, stageKey, date)) }
      : space,
  );
}

function grownIn(
  run: SeasonRun,
  planting: GardenSpace['plantings'][number],
  stageKey: StageKey,
  date: CalendarDay,
): GardenSpace['plantings'][number] {
  const crop = run.crops.get(planting.crop_slug);
  return crop === undefined ? planting : plantingAfterObservation(crop, planting, stageKey, date);
}

function settleSubject(resolutions: Resolution[], confirmation: Task, date: CalendarDay): void {
  const subject = confirmation.subject_task_id;
  if (subject === null) return;
  const index = resolutions.findIndex((entry) => entry.task.id === subject);
  const entry = resolutions[index];
  if (entry?.outcome !== null) return;
  resolutions[index] = { ...entry, outcome: 'expired', actor: 'user', on: date };
}

function unanswered(
  resolutions: readonly Resolution[],
  spaceId: string,
  at: Date,
): readonly Task[] {
  return resolutions
    .filter(
      (entry) =>
        entry.task.garden_space_id === spaceId &&
        entry.outcome === null &&
        entry.task.window_end.getTime() < at.getTime(),
    )
    .map((entry) => entry.task);
}

function expireClosed(resolutions: Resolution[], at: Date, date: CalendarDay): void {
  resolutions.forEach((entry, index) => {
    if (entry.outcome !== null) return;
    const closed = differenceInDays(entry.task.window_end, at);
    if (closed <= confirmationOpportunityDays(entry.task)) return;
    resolutions[index] = { ...entry, outcome: 'expired', actor: 'engine', on: date };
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
  resolutions.forEach((entry, index) => {
    if (entry.outcome !== null) return;
    if (!retired.has(entry.task.id)) return;
    resolutions[index] = { ...entry, outcome, actor: 'engine', on: date };
  });
}

export function recordSupersessions(
  resolutions: Resolution[],
  superseded: readonly Task[],
  date: CalendarDay,
): void {
  recordTakenBack(resolutions, superseded, 'superseded', date);
}

export function recordWithdrawals(
  resolutions: Resolution[],
  withdrawn: readonly Task[],
  date: CalendarDay,
): void {
  recordTakenBack(resolutions, withdrawn, 'withdrawn', date);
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

export function simulateSeason(run: SeasonRun): SeasonResult {
  const dates = datesOf(run);
  const recording = readForecast(run.recording);
  const minutesAWeek = minutesAWeekForBand(run.timeBudget);
  const resolutions: Resolution[] = [];
  const held: HeldCandidate[] = [];
  const rejections: { family: TaskFamily; reason: string }[] = [];
  let candidates = 0;

  let spaces = run.spaces;
  let heldSince: HeldSince = NOTHING_HELD;
  const season = { climate: run.climate, weather: recording.days, awaySince: null };

  for (const date of dates) {
    const at = parseIsoDate(date);
    expireClosed(resolutions, at, date);
    spaces = spaces.map((space) =>
      settledSpace(space, run.crops, { ...season, forecastFrom: date }, date),
    );
    const weather = forecastOn(recording, date);

    for (const space of spaces) {
      const outcome = runDay({
        at,
        today: date,
        units: run.units,
        space,
        crops: run.crops,
        climate: run.climate,
        forecast: weather.forecast,
        forecastReach: weather.reach,
        minutesAWeek,
        openTasks: openIn(resolutions, space.id, at),
        completedInWindow: completedInWindow(resolutions, space.id, at),
        recentlyReleased: releasedRecentlyIn(resolutions, space.id, at),
        answered: new Set(),
        unanswered: unanswered(resolutions, space.id, at),
        toldTooLate: plantingsToldTooLate(resolutions.map((entry) => entry.task)),
        releasedThisWeek: releasedInTheWeekBefore(resolutions, at),
        cardsThisWeek: cardsInTheWeekBefore(resolutions, space.id, at),
        heldSince,
      });
      heldSince = heldAfter(heldSince, heldEventsOf(outcome.judged), date);

      candidates += outcome.judged.length;
      held.push(...outcome.held);
      recordRejections(rejections, outcome.judged);
      recordSupersessions(resolutions, outcome.superseded, date);
      recordWithdrawals(resolutions, outcome.withdrawn, date);
      recordReleases(resolutions, outcome, date);
    }

    spaces = applyAnswers(run, resolutions, spaces, { at, date });
  }

  const lastDate = dates.at(-1);
  if (lastDate !== undefined)
    expireClosed(resolutions, addDays(parseIsoDate(lastDate), 1), lastDate);

  return { days: dates, resolutions, held, rejections, candidates, spaces };
}

export function weekOf(date: CalendarDay): CalendarDay {
  const at = parseIsoDate(date);
  // `Date.getUTCDay` counts Sunday as zero.
  const backToMonday = (at.getUTCDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
  return formatIsoDate(addDays(at, -backToMonday));
}
