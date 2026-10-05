import {
  calendarDaySchema,
  formatIsoDate,
  plantingSchema,
  type CalendarDay,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import {
  batchPlantingId,
  plantingsCoveredBy,
  plantingsHardeningOff,
  supplyAcquiredBy,
} from '@trellis/task-engine';
import { z } from 'zod';

import type { WireCandidate, WireSeededSeason } from '../generated/seeded-season';

const answerBeforeSchema = z.strictObject({
  answeredOn: calendarDaySchema,
  plantings: z.array(plantingSchema).readonly(),
  sown: z.string().min(1).nullable(),
});

export type AnswerBefore = z.infer<typeof answerBeforeSchema>;

export type AnswersBefore = Readonly<Record<string, AnswerBefore>>;

export const NOTHING_BEFORE: AnswersBefore = {};

export function answersBeforeFrom(stored: string | null): AnswersBefore {
  if (stored === null) return NOTHING_BEFORE;
  try {
    return z.record(z.string(), answerBeforeSchema).parse(JSON.parse(stored));
  } catch {
    return NOTHING_BEFORE;
  }
}

export function answersBeforeOn(befores: AnswersBefore, today: CalendarDay): AnswersBefore {
  const kept = Object.entries(befores).filter(([, before]) => before.answeredOn === today);
  return kept.length === Object.keys(befores).length ? befores : Object.fromEntries(kept);
}

function cardIn(wire: WireSeededSeason, taskId: string): WireCandidate | null {
  for (const day of wire.days) {
    const card = day.released.find((one) => one.id === taskId);
    if (card !== undefined) return card;
  }
  return null;
}

function batchSownBy(card: WireCandidate, space: GardenSpace): string | null {
  if (card.family !== 'sow.succession') return null;
  const after = space.plantings.find((planting) => planting.id === card.planting_id);
  if (after === undefined) return null;
  return batchPlantingId(space.id, after.crop_slug, formatIsoDate(new Date(card.window_start)));
}

function hardeningBeside(
  wire: WireSeededSeason,
  card: WireCandidate,
  space: GardenSpace,
): readonly Planting[] {
  if (card.family !== 'harden_off') return [];
  const named = space.plantings.find((planting) => planting.id === card.planting_id);
  const crop = named === undefined ? undefined : wire.crops[named.crop_slug];
  return crop === undefined ? [] : plantingsHardeningOff(space, crop);
}

function plantingsTouched(
  wire: WireSeededSeason,
  card: WireCandidate,
  space: GardenSpace,
): readonly Planting[] {
  const supply = supplyAcquiredBy(card);
  const touched = new Set([
    card.planting_id,
    ...(supply === null ? [] : plantingsCoveredBy(space, card, supply)).map((one) => one.id),
    ...hardeningBeside(wire, card, space).map((one) => one.id),
  ]);
  return space.plantings.filter((planting) => touched.has(planting.id));
}

export function answerBefore(
  wire: WireSeededSeason,
  taskId: string,
  answeredOn: CalendarDay,
): AnswerBefore | null {
  const card = cardIn(wire, taskId);
  if (card === null) return null;
  const space = wire.spaces.find((one) => one.id === card.garden_space_id);
  if (space === undefined) return null;
  return {
    answeredOn,
    plantings: plantingsTouched(wire, card, space),
    sown: batchSownBy(card, space),
  };
}

function endedSince(planting: Planting, before: Planting): boolean {
  return planting.ended_said_on !== undefined && before.ended_said_on === undefined;
}

function restoredPlanting(planting: Planting, before: Planting | undefined): Planting {
  if (before === undefined || endedSince(planting, before)) return planting;
  return { ...before, container_id: planting.container_id, quantity: planting.quantity };
}

function takenBackSpace(
  space: GardenSpace,
  held: ReadonlyMap<string, Planting>,
  sown: string | null,
): GardenSpace {
  const touched = space.plantings.some((planting) => held.has(planting.id) || planting.id === sown);
  if (!touched) return space;
  const plantings = space.plantings
    .filter((planting) => planting.id !== sown || held.has(planting.id))
    .map((planting) => restoredPlanting(planting, held.get(planting.id)));
  return { ...space, plantings };
}

export function withAnswerTakenBack(
  wire: WireSeededSeason,
  before: AnswerBefore,
): WireSeededSeason {
  const held = new Map(before.plantings.map((planting) => [planting.id, planting]));
  const spaces = wire.spaces.map((space) => takenBackSpace(space, held, before.sown));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}
