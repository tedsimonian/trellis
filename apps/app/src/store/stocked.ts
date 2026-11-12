import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  Container,
  GardenSpace,
  Planting,
  SupplyKind,
  TaskCandidate,
} from '@trellis/domain';
import { readinessMarkFor, withSupplyMark } from '@trellis/domain';
import {
  acquiringStarts,
  plantingAfterAcquiring,
  plantingsCoveredBy,
  supplyAcquiredBy,
} from '@trellis/task-engine';

import { candidatesById, type Season } from '../model/season';
import type { WireSeededSeason } from '../model/wire-season';
import { completions, type AnswerLog } from '../model/answer-log';

export interface Stocking {
  readonly spaceId: string;
  readonly supply: SupplyKind;
  readonly plantingIds: readonly string[];
  readonly on: CalendarDay;
}

function stillToSay(planting: Planting, supply: SupplyKind): boolean {
  return readinessMarkFor(planting, supply) !== 'have_it' || acquiringStarts(planting, supply);
}

function stockingBehind(
  season: Season,
  candidate: TaskCandidate | undefined,
  on: CalendarDay,
): Stocking | null {
  if (candidate === undefined) return null;
  if (candidate.planting_id === null) return null;
  const supply = supplyAcquiredBy(candidate);
  if (supply === null) return null;
  const space = season.spaces.find((one) => one.id === candidate.garden_space_id);
  if (space === undefined) return null;
  const covered = plantingsCoveredBy(space, season.crops, candidate, supply, on)
    .filter((planting) => stillToSay(planting, supply))
    .map((planting) => planting.id);
  return covered.length === 0 ? null : { spaceId: space.id, supply, plantingIds: covered, on };
}

export function stockingsFrom(season: Season, log: AnswerLog): readonly Stocking[] {
  const byId = candidatesById(season);
  const stocked: Stocking[] = [];
  for (const completion of completions(log)) {
    const stocking = stockingBehind(season, byId.get(completion.taskId), completion.effectiveOn);
    if (stocking !== null) stocked.push(stocking);
  }
  return stocked;
}

interface Got {
  readonly supply: SupplyKind;
  readonly on: CalendarDay;
}

function stockedPlanting(
  crop: CropRecord | undefined,
  planting: Planting,
  got: readonly Got[],
): Planting {
  return got.reduce((one, each) => {
    const marked = withSupplyMark(one, each.supply, 'have_it');
    return crop === undefined ? marked : plantingAfterAcquiring(crop, marked, each.supply, each.on);
  }, planting);
}

function filledContainerIds(
  space: GardenSpace,
  named: ReadonlyMap<string, Got[]>,
): ReadonlySet<string> {
  return new Set(
    space.plantings
      .filter((planting) =>
        (named.get(planting.id) ?? []).some((got) => got.supply === 'growing_medium'),
      )
      .map((planting) => planting.container_id),
  );
}

function stockedContainer(container: Container, filled: ReadonlySet<string>): Container {
  if (!filled.has(container.id) || container.already_filled === true) return container;
  return { ...container, already_filled: true };
}

function stockedSpace(
  space: GardenSpace,
  named: ReadonlyMap<string, Got[]>,
  crops: WireSeededSeason['crops'],
): GardenSpace {
  const plantings = space.plantings.map((planting) =>
    stockedPlanting(crops[planting.crop_slug], planting, named.get(planting.id) ?? []),
  );
  const filled = filledContainerIds(space, named);
  const containers = space.containers.map((container) => stockedContainer(container, filled));
  const unchanged =
    plantings.every((planting, at) => planting === space.plantings[at]) &&
    containers.every((container, at) => container === space.containers[at]);
  return unchanged ? space : { ...space, plantings, containers };
}

function suppliesByPlanting(stockings: readonly Stocking[]): ReadonlyMap<string, Got[]> {
  const named = new Map<string, Got[]>();
  for (const stocking of stockings) {
    for (const plantingId of stocking.plantingIds) {
      const got = named.get(plantingId) ?? [];
      got.push({ supply: stocking.supply, on: stocking.on });
      named.set(plantingId, got);
    }
  }
  return named;
}

export function withStockings(
  wire: WireSeededSeason,
  stockings: readonly Stocking[],
): WireSeededSeason {
  if (stockings.length === 0) return wire;
  const named = suppliesByPlanting(stockings);
  const spaces = wire.spaces.map((space) => stockedSpace(space, named, wire.crops));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}
