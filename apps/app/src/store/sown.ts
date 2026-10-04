import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  formatIsoDate,
  type GardenSpace,
  type Planting,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';
import { SOWING_FAMILIES, batchSownBySuccession, plantingAfterSowing } from '@trellis/task-engine';

import { candidatesById, type Season } from '../model/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { standingAnswers, type AnswerLog, type Completion } from '../model/answer-log';
import { forecastCarriesARebuild } from './replan';
import { resowingPositions } from './resown';

export interface Sowing {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly family: TaskFamily;
  readonly on: CalendarDay;
}

export interface Batch {
  readonly spaceId: string;
  readonly planting: Planting;
}

export interface Sown {
  readonly started: readonly Sowing[];
  readonly batches: readonly Batch[];
}

interface PlannedPlanting {
  readonly spaceId: string;
  readonly planting: Planting;
}

function plannedPlantings(season: Season): ReadonlyMap<string, PlannedPlanting> {
  const planned = new Map<string, PlannedPlanting>();
  for (const space of season.spaces) {
    for (const planting of space.plantings) {
      if (planting.status === 'planned') planned.set(planting.id, { spaceId: space.id, planting });
    }
  }
  return planned;
}

function sowingBehind(
  planned: ReadonlyMap<string, PlannedPlanting>,
  candidate: TaskCandidate,
  on: CalendarDay,
): Sowing | null {
  const plantingId = candidate.planting_id;
  if (plantingId === null || !SOWING_FAMILIES.includes(candidate.family)) return null;
  const chosen = planned.get(plantingId);
  if (chosen === undefined) return null;
  return { spaceId: chosen.spaceId, plantingId, family: candidate.family, on };
}

interface Chain {
  readonly space: GardenSpace;
  readonly crop: CropRecord;
  readonly afterPlantingId: string;
}

function chainBehind(season: Season, candidate: TaskCandidate): Chain | null {
  const space = season.spaces.find((held) => held.id === candidate.garden_space_id);
  if (space === undefined) return null;
  const after = space.plantings.find((held) => held.id === candidate.planting_id);
  if (after === undefined) return null;
  const crop = season.crops.get(after.crop_slug);
  if (crop === undefined) return null;
  return { space, crop, afterPlantingId: after.id };
}

function batchBehind(season: Season, candidate: TaskCandidate, on: CalendarDay): Batch | null {
  if (candidate.family !== 'sow.succession') return null;
  const chain = chainBehind(season, candidate);
  if (chain === null) return null;
  const planting = batchSownBySuccession(chain.space, chain.crop, {
    dueOn: formatIsoDate(candidate.window_start),
    afterPlantingId: chain.afterPlantingId,
    on,
  });
  return planting === null ? null : { spaceId: chain.space.id, planting };
}

function sowingAnswers(season: Season, log: AnswerLog): readonly Completion[] {
  const resownAt = resowingPositions(season, log);
  const byId = candidatesById(season);
  const follows = (taskId: string, at: number): boolean =>
    at > (resownAt.get(byId.get(taskId)?.planting_id ?? '') ?? -1);
  return standingAnswers(log).filter(
    (record, at): record is Completion => record.answer === 'done' && follows(record.taskId, at),
  );
}

export function sowingsFrom(season: Season, log: AnswerLog): Sown {
  const byId = candidatesById(season);
  const planned = plannedPlantings(season);
  const started = new Map<string, Sowing>();
  const batches = new Map<string, Batch>();
  for (const completion of sowingAnswers(season, log)) {
    const candidate = byId.get(completion.taskId);
    if (candidate === undefined) continue;
    const sowing = sowingBehind(planned, candidate, completion.effectiveOn);
    if (sowing !== null) started.set(sowing.plantingId, sowing);
    const batch = batchBehind(season, candidate, completion.effectiveOn);
    if (batch !== null) batches.set(batch.planting.id, batch);
  }
  return { started: [...started.values()], batches: [...batches.values()] };
}

interface SpaceSowings {
  readonly started: ReadonlyMap<string, Sowing>;
  readonly batches: readonly Planting[];
}

function sowingsForSpace(space: GardenSpace, sown: Sown): SpaceSowings {
  return {
    started: new Map(
      sown.started
        .filter((sowing) => sowing.spaceId === space.id)
        .map((sowing) => [sowing.plantingId, sowing]),
    ),
    batches: sown.batches
      .filter((batch) => batch.spaceId === space.id)
      .map((batch) => batch.planting),
  };
}

function sownPlanting(
  crops: WireSeededSeason['crops'],
  planting: Planting,
  sowing: Sowing | undefined,
): Planting {
  const crop = crops[planting.crop_slug];
  if (sowing === undefined || crop === undefined) return planting;
  return plantingAfterSowing(crop, planting, sowing.family, sowing.on);
}

function sownSpace(space: GardenSpace, crops: WireSeededSeason['crops'], sown: Sown): GardenSpace {
  const mine = sowingsForSpace(space, sown);
  const held = new Set(space.plantings.map((planting) => planting.id));
  const fresh = mine.batches.filter((batch) => !held.has(batch.id));
  const plantings = space.plantings.map((planting) =>
    sownPlanting(crops, planting, mine.started.get(planting.id)),
  );
  const moved = plantings.some((planting, at) => planting !== space.plantings[at]);
  if (!moved && fresh.length === 0) return space;
  return { ...space, plantings: [...plantings, ...fresh] };
}

export function withSowings(wire: WireSeededSeason, sown: Sown): WireSeededSeason {
  const spaces = wire.spaces.map((space) => sownSpace(space, wire.crops, sown));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}

export function forecastStillReaches(wire: WireSeededSeason, today: CalendarDay): boolean {
  return forecastCarriesARebuild(wire.forecast, today);
}
