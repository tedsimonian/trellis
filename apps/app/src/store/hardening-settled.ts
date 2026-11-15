import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  lastUsableDate,
  type CalendarDay,
  type GardenSpace,
  type Planting,
  type TaskFamily,
} from '@trellis/domain';
import {
  hardeningRunLength,
  plantingHardenedOff,
  plantingIdsWateredBy,
  plantingsHardeningOff,
} from '@trellis/task-engine';

import type { WireSeededDay, WireSeededSeason } from '../model/wire-season';
import type { BringBack } from './ended';

const SETTLED_FAMILIES: ReadonlySet<TaskFamily> = new Set(['harden_off', 'water.indoor']);

function runLengthOf(planting: Planting, crop: CropRecord): number {
  return planting.hardening_run_days ?? hardeningRunLength(crop);
}

function isHardeningOff(
  space: GardenSpace,
  crops: Readonly<Record<string, CropRecord>>,
  planting: Planting,
): boolean {
  const crop = crops[planting.crop_slug];
  return crop !== undefined && plantingsHardeningOff(space, crop).includes(planting);
}

function idsHardeningIn(
  space: GardenSpace,
  crops: Readonly<Record<string, CropRecord>>,
  settled: ReadonlySet<string>,
): readonly string[] {
  return space.plantings
    .filter((planting) => settled.has(planting.id) && isHardeningOff(space, crops, planting))
    .map((planting) => planting.id);
}

function closedSpace(
  space: GardenSpace,
  crops: Readonly<Record<string, CropRecord>>,
  closed: ReadonlySet<string>,
  on: CalendarDay,
): GardenSpace {
  const plantings = space.plantings.map((planting) => {
    const crop = crops[planting.crop_slug];
    return crop === undefined || !closed.has(planting.id)
      ? planting
      : plantingHardenedOff(planting, on, runLengthOf(planting, crop));
  });
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

type WireCard = WireSeededDay['released'][number];

function isOpenIndoorWork(
  card: WireCard,
  closed: ReadonlySet<string>,
  answered: ReadonlySet<string>,
  today: CalendarDay,
): boolean {
  if (!SETTLED_FAMILIES.has(card.family) || answered.has(card.id)) return false;
  if (lastUsableDate({ window_end: new Date(card.window_end) }) < today) return false;
  const named = plantingIdsWateredBy(card);
  return named.length > 0 && named.every((id) => closed.has(id));
}

function withoutIndoorWork(
  days: readonly WireSeededDay[],
  closed: ReadonlySet<string>,
  answered: ReadonlySet<string>,
  today: CalendarDay,
): readonly WireSeededDay[] {
  const open = (card: WireCard): boolean => isOpenIndoorWork(card, closed, answered, today);
  const kept = days.map((day) => {
    if (day.date > today) return day;
    const moved = day.released.filter(open);
    if (moved.length === 0) return day;
    return {
      ...day,
      released: day.released.filter((card) => !open(card)),
      withdrawn: [...day.withdrawn, ...moved],
    };
  });
  return kept.every((day, at) => day === days[at]) ? days : kept;
}

export function withHardeningSettled(
  wire: WireSeededSeason,
  settled: readonly BringBack[],
  answered: ReadonlySet<string>,
  on: CalendarDay,
): WireSeededSeason {
  const asked = new Set(settled.map((one) => one.plantingId));
  const closed = new Set(wire.spaces.flatMap((space) => idsHardeningIn(space, wire.crops, asked)));
  if (closed.size === 0) return wire;
  const spaces = wire.spaces.map((space) => closedSpace(space, wire.crops, closed, on));
  return { ...wire, spaces, days: withoutIndoorWork(wire.days, closed, answered, on) };
}
