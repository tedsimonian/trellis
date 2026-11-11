import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  lastUsableDate,
  type CalendarDay,
  type GardenSpace,
  type Planting,
  type StageKey,
} from '@trellis/domain';
import { isStageObservation, standingOn } from '@trellis/task-engine';

import type { WireSeededDay, WireSeededSeason } from '../model/wire-season';

export interface StageCorrection {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly stageKey: StageKey;
  readonly on: CalendarDay;
}

export function stagesAhead(
  crop: CropRecord,
  planting: Planting,
  on: CalendarDay,
): readonly StageKey[] {
  if (planting.status !== 'active') return [];
  const standing = standingOn(crop, planting, on).stageKey;
  const at = crop.stages.findIndex((stage) => stage.stage_key === standing);
  return at < 0 ? [] : crop.stages.slice(at + 1).map((stage) => stage.stage_key);
}

export function stagesToPick(
  crop: CropRecord,
  planting: Planting,
  on: CalendarDay,
): readonly StageKey[] {
  if (planting.status !== 'active') return [];
  const standing = standingOn(crop, planting, on).stageKey;
  const stages = crop.stages.map((stage) => stage.stage_key);
  return stages.includes(standing) ? stages.filter((stage) => stage !== standing) : [];
}

function movesBack(crop: CropRecord, planting: Planting, correction: StageCorrection): boolean {
  const stages = crop.stages.map((stage) => stage.stage_key);
  const standing = standingOn(crop, planting, correction.on).stageKey;
  return stages.indexOf(correction.stageKey) < stages.indexOf(standing);
}

function correctedPlanting(
  planting: Planting,
  crop: CropRecord | undefined,
  correction: StageCorrection,
): Planting {
  if (crop === undefined) return planting;
  if (!stagesToPick(crop, planting, correction.on).includes(correction.stageKey)) return planting;
  return { ...planting, current_stage_key: correction.stageKey, stage_entered_on: correction.on };
}

function correctedSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  correction: StageCorrection,
): GardenSpace {
  if (space.id !== correction.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === correction.plantingId
      ? correctedPlanting(planting, crops.get(planting.crop_slug), correction)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

function openWork(
  candidate: WireSeededDay['released'][number],
  plantingId: string,
  answered: ReadonlySet<string>,
  today: CalendarDay,
): boolean {
  return (
    candidate.planting_id === plantingId &&
    !candidate.weather_dependent &&
    !answered.has(candidate.id) &&
    lastUsableDate({ window_end: new Date(candidate.window_end) }) >= today
  );
}

function openStageQuestion(
  candidate: WireSeededDay['released'][number],
  plantingId: string,
  answered: ReadonlySet<string>,
  today: CalendarDay,
): boolean {
  return (
    isStageObservation(candidate.template_id) && openWork(candidate, plantingId, answered, today)
  );
}

interface Withdrawal {
  readonly isOpen: (
    candidate: WireSeededDay['released'][number],
    plantingId: string,
    answered: ReadonlySet<string>,
    today: CalendarDay,
  ) => boolean;
  readonly reachesToday: boolean;
}

const LATER_WORK: Withdrawal = { isOpen: openWork, reachesToday: false };

const STAGE_QUESTION: Withdrawal = { isOpen: openStageQuestion, reachesToday: true };

function untouched(day: WireSeededDay, today: CalendarDay, withdrawal: Withdrawal): boolean {
  return withdrawal.reachesToday ? day.date > today : day.date >= today;
}

function withOpenWorkWithdrawn(
  days: readonly WireSeededDay[],
  plantingId: string,
  answered: ReadonlySet<string>,
  today: CalendarDay,
  withdrawal: Withdrawal,
): readonly WireSeededDay[] {
  const open = (candidate: WireSeededDay['released'][number]): boolean =>
    withdrawal.isOpen(candidate, plantingId, answered, today);
  const kept = days.map((day) => {
    if (untouched(day, today, withdrawal)) return day;
    const moved = day.released.filter(open);
    if (moved.length === 0) return day;
    return {
      ...day,
      released: day.released.filter((candidate) => !open(candidate)),
      withdrawn: [...day.withdrawn, ...moved],
    };
  });
  return kept.every((day, at) => day === days[at]) ? days : kept;
}

function movedBack(wire: WireSeededSeason, correction: StageCorrection): boolean {
  const space = wire.spaces.find((held) => held.id === correction.spaceId);
  const planting = space?.plantings.find((held) => held.id === correction.plantingId);
  const crop = planting === undefined ? undefined : wire.crops[planting.crop_slug];
  if (planting === undefined || crop === undefined) return false;
  return (
    stagesToPick(crop, planting, correction.on).includes(correction.stageKey) &&
    movesBack(crop, planting, correction)
  );
}

export function withStageCorrected(
  wire: WireSeededSeason,
  correction: StageCorrection,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  const spaces = wire.spaces.map((space) => correctedSpace(space, crops, correction));
  if (spaces.every((space, at) => space === wire.spaces[at])) return wire;
  const withdrawal = movedBack(wire, correction) ? LATER_WORK : STAGE_QUESTION;
  const days = withOpenWorkWithdrawn(
    wire.days,
    correction.plantingId,
    answered,
    correction.on,
    withdrawal,
  );
  return { ...wire, spaces, days };
}
