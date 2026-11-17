import type { CropRecord, CropStage, StageEntryCondition } from '@trellis/crop-schema/pure';
import {
  addDays,
  formatIsoDate,
  parseIsoDate,
  type CalendarDay,
  type FrostTolerance,
  type HarvestMethod,
  type Planting,
  type StageAction,
  type StageLookSaidNotYet,
  type StageEntryConditionKind,
  type StageKey,
  type TaskFamily,
} from '@trellis/domain';

const HARVEST_TAKES_THE_WHOLE_PLANT: Readonly<Record<HarvestMethod, boolean>> = {
  single_cut: true,
  lift_whole: true,
  dig: true,
  cut_and_come_again: false,
  successive_pick: false,
};

export function harvestTakesTheWholePlant(crop: CropRecord): boolean {
  return HARVEST_TAKES_THE_WHOLE_PLANT[crop.harvest.harvest_method];
}

export const ASSUMPTION_NOTICE_DAYS = 7;

export const LOOKS_BEFORE_EXIT = 2;

export interface AssumedStage {
  readonly stageKey: StageKey;
  readonly on: CalendarDay;
}

export interface StageStanding {
  readonly stageKey: StageKey;
  readonly enteredOn: CalendarDay;
  readonly waitingOn: StageWait;
  readonly lastAssumed: AssumedStage | null;
}

export type StageWait =
  | {
      readonly kind: 'not_started';
    }
  | {
      readonly kind: 'observation';
      readonly stageKey: StageKey;
      readonly prompt: string;
    }
  | {
      readonly kind: 'elapsed';
      readonly stageKey: StageKey;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'task';
      readonly stageKey: StageKey;
      readonly family: TaskFamily;
    }
  | {
      readonly kind: 'no_reader';
      readonly stageKey: StageKey;
      readonly condition: StageEntryConditionKind;
    }
  | {
      readonly kind: 'end_of_spine';
    }
  | {
      readonly kind: 'off_spine';
    };

function stageEnteredByCompleting(
  stages: readonly CropStage[],
  family: TaskFamily,
): CropStage | undefined {
  return stages.find((stage) => {
    const condition = stage.entry_condition;
    return condition.kind === 'task_completed' && condition.family === family;
  });
}

export function stageBeforePlantingOut(crop: CropRecord): CropStage | undefined {
  const index = crop.stages.findIndex(
    (stage) =>
      stage.entry_condition.kind === 'task_completed' &&
      stage.entry_condition.family === 'transplant',
  );
  return index <= 0 ? undefined : crop.stages[index - 1];
}

export const SOWING_FAMILIES: readonly TaskFamily[] = ['sow.direct', 'sow.indoor'];

function entersOnASowing(stage: CropStage): boolean {
  const condition = stage.entry_condition;
  return condition.kind === 'task_completed' && SOWING_FAMILIES.includes(condition.family);
}

export function stageASowingEnters(
  stages: readonly CropStage[],
  family: TaskFamily,
): CropStage | undefined {
  return stageEnteredByCompleting(stages, family) ?? stages.find(entersOnASowing);
}

function stagesFromSowingUntil(
  crop: CropRecord,
  family: TaskFamily,
  action: StageAction,
): readonly CropStage[] | null {
  const sown = stageASowingEnters(crop.stages, family);
  if (sown === undefined) return null;
  const from = crop.stages.indexOf(sown);
  const wanting = crop.stages.findIndex(
    (stage, index) => index >= from && stage.actions.includes(action),
  );
  return wanting < 0 ? null : crop.stages.slice(from, wanting);
}

function shortestDaysThrough(stages: readonly CropStage[]): number | null {
  let days = 0;
  for (const stage of stages) {
    const band = stage.typical_duration_days;
    if (band === undefined) return null;
    days += band.min;
  }
  return days;
}

export function daysFromSowingToAStageWanting(
  crop: CropRecord,
  family: TaskFamily,
  action: StageAction,
): number | null {
  const stages = stagesFromSowingUntil(crop, family, action);
  return stages === null ? null : shortestDaysThrough(stages);
}

export function plantingAfterSowing(
  crop: CropRecord,
  planting: Planting,
  family: TaskFamily,
  on: CalendarDay,
): Planting {
  if (planting.status !== 'planned') return planting;
  if (!SOWING_FAMILIES.includes(family)) return planting;
  const stage = stageASowingEnters(crop.stages, family);
  if (stage === undefined) return planting;
  return {
    ...planting,
    status: 'active',
    current_stage_key: stage.stage_key,
    stage_entered_on: on,
    started_on: on,
    raised_under_cover: family === 'sow.indoor',
  };
}

export function plantingAfterCompletedTask(
  crop: CropRecord,
  planting: Planting,
  family: TaskFamily,
  on: CalendarDay,
): Planting {
  if (planting.status !== 'active') return planting;
  const wait = standingOn(crop, planting, on).waitingOn;
  if (wait.kind !== 'task' || wait.family !== family) return planting;
  return { ...planting, current_stage_key: wait.stageKey, stage_entered_on: on };
}

function dayAfter(enteredOn: CalendarDay, days: number): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(enteredOn), days));
}

function raisedOnlyUnderCover(crop: CropRecord, planting: Planting): boolean {
  return planting.source === 'seedling' || !crop.sowing.propagation_methods.includes('direct_sow');
}

export function wasRaisedUnderCover(crop: CropRecord, planting: Planting): boolean {
  return planting.raised_under_cover ?? raisedOnlyUnderCover(crop, planting);
}

export type RaisedIn = 'under_cover' | 'where_it_grows';

function raisedInOf(crop: CropRecord, planting: Planting): RaisedIn {
  return wasRaisedUnderCover(crop, planting) ? 'under_cover' : 'where_it_grows';
}

function entryConditionOf(stage: CropStage, raisedIn: RaisedIn): StageEntryCondition {
  if (raisedIn === 'under_cover') return stage.entry_condition;
  return stage.entry_condition_direct_sown ?? stage.entry_condition;
}

function entersOnPlantingOut(condition: StageEntryCondition): boolean {
  return condition.kind === 'task_completed' && condition.family === 'transplant';
}

function timedEntryOf(
  stage: CropStage,
  enteredOn: CalendarDay,
  raisedIn: RaisedIn,
): CalendarDay | null {
  const condition = entryConditionOf(stage, raisedIn);
  if (raisedIn === 'where_it_grows' && entersOnPlantingOut(condition)) return enteredOn;
  return condition.kind === 'elapsed_days' ? dayAfter(enteredOn, condition.days) : null;
}

function firstDayPastTheLongestStay(
  crop: CropRecord,
  standing: Pick<StageStanding, 'stageKey' | 'enteredOn'>,
): CalendarDay | null {
  const longest = stageFor(crop, standing.stageKey)?.typical_duration_days?.max;
  return longest === undefined ? null : dayAfter(standing.enteredOn, longest);
}

function isOnOrAfter(day: CalendarDay, from: CalendarDay | null): boolean {
  return from !== null && day >= from;
}

export function notYetsPastTheLongestStay(
  crop: CropRecord,
  planting: Planting,
  lookStage: StageKey,
  standing: Pick<StageStanding, 'stageKey' | 'enteredOn'>,
): number {
  const said = planting.look_said_not_yet;
  const from = firstDayPastTheLongestStay(crop, standing);
  return said?.stage_key === lookStage && isOnOrAfter(said.on, from) ? said.past_longest_stay : 0;
}

export function notYetsPastTheLongestStayAfter(
  crop: CropRecord,
  planting: Planting,
  lookStage: StageKey,
  on: CalendarDay,
): number {
  const standing = standingOn(crop, planting, on);
  const before = notYetsPastTheLongestStay(crop, planting, lookStage, standing);
  const from = firstDayPastTheLongestStay(crop, standing);
  return isOnOrAfter(on, from) ? before + 1 : before;
}

function laterDay(left: CalendarDay, right: CalendarDay): CalendarDay {
  return left > right ? left : right;
}

function windowStartsOn(
  next: CropStage,
  enteredOn: CalendarDay,
  look: StageLookSaidNotYet | undefined,
): CalendarDay {
  return look?.stage_key === next.stage_key ? laterDay(enteredOn, look.on) : enteredOn;
}

interface Position {
  readonly stageKey: StageKey;
  readonly enteredOn: CalendarDay;
}

interface SpineWalk {
  readonly crop: CropRecord;
  readonly planting: Planting;
  readonly raisedIn: RaisedIn;
  readonly on: CalendarDay;
}

function assumedEntryOf(walk: SpineWalk, sitting: Position, next: CropStage): CalendarDay | null {
  const band = stageFor(walk.crop, sitting.stageKey)?.typical_duration_days;
  if (band === undefined) return null;
  if (entryConditionOf(next, walk.raisedIn).kind !== 'user_observation') return null;
  const from = windowStartsOn(next, sitting.enteredOn, walk.planting.look_said_not_yet);
  return dayAfter(from, band.max + (band.max - band.min));
}

function waitForJob(stage: CropStage, condition: StageEntryCondition): StageWait {
  return condition.kind === 'task_completed'
    ? { kind: 'task', stageKey: stage.stage_key, family: condition.family }
    : { kind: 'no_reader', stageKey: stage.stage_key, condition: condition.kind };
}

function waitFor(stage: CropStage, enteredOn: CalendarDay, raisedIn: RaisedIn): StageWait {
  const condition = entryConditionOf(stage, raisedIn);
  if (condition.kind === 'user_observation') {
    return { kind: 'observation', stageKey: stage.stage_key, prompt: condition.prompt };
  }
  if (condition.kind === 'elapsed_days') {
    return { kind: 'elapsed', stageKey: stage.stage_key, on: dayAfter(enteredOn, condition.days) };
  }
  return waitForJob(stage, condition);
}

function entryOn(
  walk: SpineWalk,
  sitting: Position,
  next: CropStage,
): { readonly on: CalendarDay; readonly assumed: boolean } | null {
  const timed = timedEntryOf(next, sitting.enteredOn, walk.raisedIn);
  if (timed !== null) return { on: timed, assumed: false };
  const notYets = notYetsPastTheLongestStay(walk.crop, walk.planting, next.stage_key, sitting);
  if (notYets >= LOOKS_BEFORE_EXIT) return null;
  const assumed = assumedEntryOf(walk, sitting, next);
  return assumed === null ? null : { on: assumed, assumed: true };
}

function assumedAfter(
  entry: { readonly on: CalendarDay; readonly assumed: boolean },
  next: CropStage,
  before: AssumedStage | null,
): AssumedStage | null {
  return entry.assumed ? { stageKey: next.stage_key, on: entry.on } : before;
}

function walkedSpine(walk: SpineWalk, start: Position, from: number): StageStanding {
  let sitting = start;
  let lastAssumed: AssumedStage | null = null;
  for (const next of walk.crop.stages.slice(from + 1)) {
    const entry = entryOn(walk, sitting, next);
    if (entry === null || entry.on > walk.on) {
      return {
        ...sitting,
        waitingOn: waitFor(next, sitting.enteredOn, walk.raisedIn),
        lastAssumed,
      };
    }
    lastAssumed = assumedAfter(entry, next, lastAssumed);
    sitting = { stageKey: next.stage_key, enteredOn: entry.on };
  }
  return { ...sitting, waitingOn: { kind: 'end_of_spine' }, lastAssumed };
}

export function standingOn(crop: CropRecord, planting: Planting, on: CalendarDay): StageStanding {
  const sitting: Position = {
    stageKey: planting.current_stage_key,
    enteredOn: planting.stage_entered_on,
  };
  if (planting.status !== 'active') {
    return { ...sitting, waitingOn: { kind: 'not_started' }, lastAssumed: null };
  }

  const from = crop.stages.findIndex((stage) => stage.stage_key === sitting.stageKey);
  if (from === -1) return { ...sitting, waitingOn: { kind: 'off_spine' }, lastAssumed: null };

  return walkedSpine({ crop, planting, raisedIn: raisedInOf(crop, planting), on }, sitting, from);
}

export function advancedPlanting(crop: CropRecord, planting: Planting, on: CalendarDay): Planting {
  const standing = standingOn(crop, planting, on);
  if (standing.stageKey === planting.current_stage_key) return planting;
  return {
    ...planting,
    current_stage_key: standing.stageKey,
    stage_entered_on: standing.enteredOn,
  };
}

export function isStillBeingTold(
  assumed: AssumedStage | null,
  on: CalendarDay,
): assumed is AssumedStage {
  return assumed !== null && on < dayAfter(assumed.on, ASSUMPTION_NOTICE_DAYS);
}

export function grownPlanting(crop: CropRecord, planting: Planting, on: CalendarDay): Planting {
  const { lastAssumed } = standingOn(crop, planting, on);
  const grownTo = isStillBeingTold(lastAssumed, on) ? dayAfter(lastAssumed.on, -1) : on;
  return advancedPlanting(crop, planting, grownTo);
}

function isWaitingToBePlantedOut(
  crop: CropRecord,
  waiting: CropStage,
  planting: Planting,
): boolean {
  const at = stageIndex(crop, planting.current_stage_key);
  return at >= 0 && at <= stageIndex(crop, waiting.stage_key);
}

function stageIndex(crop: CropRecord, stageKey: string): number {
  return crop.stages.findIndex((stage) => stage.stage_key === stageKey);
}

export function isUnderCover(crop: CropRecord, planting: Planting): boolean {
  const waiting = stageBeforePlantingOut(crop);
  if (waiting === undefined) return false;
  if (!isWaitingToBePlantedOut(crop, waiting, planting)) return false;
  return wasRaisedUnderCover(crop, planting);
}

export function stageFor(crop: CropRecord, stageKey: string): CropStage | undefined {
  return crop.stages.find((stage) => stage.stage_key === stageKey);
}

export function stageWanting(
  crop: CropRecord,
  planting: Planting,
  action: StageAction,
): CropStage | null {
  if (planting.status !== 'active') return null;
  const stage = stageFor(crop, planting.current_stage_key);
  return stage?.actions.includes(action) === true ? stage : null;
}

export function hasAStageStillWanting(
  crop: CropRecord,
  planting: Planting,
  action: StageAction,
): boolean {
  const current = stageIndex(crop, planting.current_stage_key);
  return current >= 0 && crop.stages.slice(current).some((stage) => stage.actions.includes(action));
}

export function frostToleranceAtStage(crop: CropRecord, planting: Planting): FrostTolerance {
  const stage = stageFor(crop, planting.current_stage_key);
  return stage?.frost_tolerance_at_stage ?? crop.suitability.frost_tolerance;
}
