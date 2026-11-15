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
  isUnderCover,
  plantingHardenedOff,
  plantingIdsWateredBy,
  plantingsHardeningOff,
} from '@trellis/task-engine';

import type { WireSeededDay, WireSeededSeason } from '../model/wire-season';
import type { StageCorrection } from './corrected';
import type { BringBack } from './ended';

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

function isOpenCard(
  card: WireCard,
  family: TaskFamily,
  answered: ReadonlySet<string>,
  today: CalendarDay,
): boolean {
  return (
    card.family === family &&
    !answered.has(card.id) &&
    lastUsableDate({ window_end: new Date(card.window_end) }) >= today
  );
}

function namesOnly(card: WireCard, closed: ReadonlySet<string>): boolean {
  const named = plantingIdsWateredBy(card);
  return named.length > 0 && named.every((id) => closed.has(id));
}

function isOpenWorkOf(
  card: WireCard,
  family: TaskFamily,
  closed: ReadonlySet<string>,
  answered: ReadonlySet<string>,
  today: CalendarDay,
): boolean {
  return isOpenCard(card, family, answered, today) && namesOnly(card, closed);
}

function withoutOpenWork(
  days: readonly WireSeededDay[],
  family: TaskFamily,
  closed: ReadonlySet<string>,
  answered: ReadonlySet<string>,
  today: CalendarDay,
): readonly WireSeededDay[] {
  const open = (card: WireCard): boolean => isOpenWorkOf(card, family, closed, answered, today);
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
  return { ...wire, spaces, days: withoutOpenWork(wire.days, 'harden_off', closed, answered, on) };
}

function isPlantedOut(
  space: GardenSpace,
  crops: Readonly<Record<string, CropRecord>>,
  planting: Planting,
): boolean {
  const crop = crops[planting.crop_slug];
  if (crop === undefined || space.exposure !== 'outdoor') return false;
  return planting.status === 'active' && !isUnderCover(crop, planting);
}

export function withPlantedOutSettled(
  wire: WireSeededSeason,
  corrections: readonly StageCorrection[],
  answered: ReadonlySet<string>,
  on: CalendarDay,
): WireSeededSeason {
  const picked = new Set(corrections.map((correction) => correction.plantingId));
  const outside = new Set(
    wire.spaces.flatMap((space) =>
      space.plantings
        .filter((planting) => picked.has(planting.id) && isPlantedOut(space, wire.crops, planting))
        .map((planting) => planting.id),
    ),
  );
  if (outside.size === 0) return wire;
  const days = withoutOpenWork(wire.days, 'water.indoor', outside, answered, on);
  return days === wire.days ? wire : { ...wire, days };
}
