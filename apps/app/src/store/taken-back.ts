import {
  calendarDaySchema,
  formatIsoDate,
  plantingSchema,
  type CalendarDay,
  type Container,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import {
  batchPlantingId,
  plantingIdsWateredBy,
  plantingsCoveredBy,
  plantingsHardeningOff,
  supplyAcquiredBy,
} from '@trellis/task-engine';
import { z } from 'zod';

import type { WireCandidate, WireSeededSeason } from '../model/wire-season';
import { withContainersMapped, withSpacesMapped } from '../model/unchanged';

const answerBeforeSchema = z.strictObject({
  answeredOn: calendarDaySchema,
  plantings: z.array(plantingSchema).readonly(),
  fills: z.array(z.string().min(1)).readonly().default([]),
  after: z.array(plantingSchema).readonly(),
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
  return plantingIdsWateredBy(card).flatMap((plantingId) => {
    const named = space.plantings.find((planting) => planting.id === plantingId);
    const crop = named === undefined ? undefined : wire.crops[named.crop_slug];
    return crop === undefined ? [] : plantingsHardeningOff(space, crop);
  });
}

function plantingsTouched(
  wire: WireSeededSeason,
  card: WireCandidate,
  space: GardenSpace,
  answeredOn: CalendarDay,
): readonly Planting[] {
  const supply = supplyAcquiredBy(card);
  const touched = new Set([
    card.planting_id,
    ...(supply === null
      ? []
      : plantingsCoveredBy(space, new Map(Object.entries(wire.crops)), card, supply, answeredOn)
    ).map((one) => one.id),
    ...hardeningBeside(wire, card, space).map((one) => one.id),
  ]);
  return space.plantings.filter((planting) => touched.has(planting.id));
}

function fillsTouched(
  card: WireCandidate,
  space: GardenSpace,
  touched: readonly Planting[],
): AnswerBefore['fills'] {
  if (supplyAcquiredBy(card) !== 'growing_medium') return [];
  const ids = new Set(touched.map((planting) => planting.container_id));
  return space.containers
    .filter((container) => ids.has(container.id) && container.already_filled !== true)
    .map((container) => container.id);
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
  const plantings = plantingsTouched(wire, card, space, answeredOn);
  return {
    answeredOn,
    plantings,
    fills: fillsTouched(card, space, plantings),
    after: [],
    sown: batchSownBy(card, space),
  };
}

export function answersBefore(
  wire: WireSeededSeason,
  taskIds: readonly string[],
  answeredOn: CalendarDay,
): AnswersBefore {
  return Object.fromEntries(
    taskIds.flatMap((taskId) => {
      const before = answerBefore(wire, taskId, answeredOn);
      return before === null ? [] : [[taskId, before] as const];
    }),
  );
}

function plantingIn(wire: WireSeededSeason, plantingId: string): Planting | undefined {
  for (const space of wire.spaces) {
    const found = space.plantings.find((planting) => planting.id === plantingId);
    if (found !== undefined) return found;
  }
  return undefined;
}

export function withAfterPinned(
  before: AnswerBefore,
  wire: WireSeededSeason,
  plantingIds: readonly string[],
): AnswerBefore {
  const pinned = new Set(before.after.map((planting) => planting.id));
  const pinning = before.plantings.flatMap((planting) => {
    if (pinned.has(planting.id) || !plantingIds.includes(planting.id)) return [];
    const now = plantingIn(wire, planting.id);
    return now === undefined ? [] : [now];
  });
  return pinning.length === 0 ? before : { ...before, after: [...before.after, ...pinning] };
}

export function withAftersPinned(
  befores: AnswersBefore,
  wire: WireSeededSeason,
  plantingIds: readonly string[],
): AnswersBefore {
  const pinned = Object.entries(befores).map(
    ([taskId, before]) => [taskId, withAfterPinned(before, wire, plantingIds)] as const,
  );
  return pinned.every(([taskId, before]) => befores[taskId] === before)
    ? befores
    : Object.fromEntries(pinned);
}

function endedSince(planting: Planting, before: Planting): boolean {
  return planting.ended_said_on !== undefined && before.ended_said_on === undefined;
}

type PlantingField = keyof Planting;

const FIELDS_TOGETHER: readonly (readonly PlantingField[])[] = [
  ['current_stage_key', 'stage_entered_on'],
];

function fieldsOf(planting: Planting, before: Planting): readonly (readonly PlantingField[])[] {
  const together = new Set(FIELDS_TOGETHER.flat());
  const alone = [...new Set([...Object.keys(before), ...Object.keys(planting)])]
    .map((key) => key as PlantingField)
    .filter((key) => !together.has(key))
    .map((key) => [key]);
  return [...FIELDS_TOGETHER, ...alone];
}

function sameValue(one: unknown, other: unknown): boolean {
  return one === other || JSON.stringify(one) === JSON.stringify(other);
}

function restoredPlanting(
  planting: Planting,
  before: Planting | undefined,
  after: Planting | undefined,
): Planting {
  if (before === undefined || endedSince(planting, before)) return planting;
  const doneLeft = after ?? planting;
  const restored: Partial<Record<PlantingField, unknown>> = {};
  for (const fields of fieldsOf(planting, before)) {
    const stillDone = fields.every((field) => sameValue(planting[field], doneLeft[field]));
    for (const field of fields) {
      const value = stillDone ? before[field] : planting[field];
      if (value !== undefined) restored[field] = value;
    }
  }
  return {
    ...(restored as Planting),
    container_id: planting.container_id,
    quantity: planting.quantity,
  };
}

function takenBackSpace(
  space: GardenSpace,
  before: ReadonlyMap<string, Planting>,
  after: ReadonlyMap<string, Planting>,
  sown: string | null,
): GardenSpace {
  const touched = space.plantings.some(
    (planting) => before.has(planting.id) || planting.id === sown,
  );
  if (!touched) return space;
  const plantings = space.plantings
    .filter((planting) => planting.id !== sown || before.has(planting.id))
    .map((planting) => restoredPlanting(planting, before.get(planting.id), after.get(planting.id)));
  return { ...space, plantings };
}

function unfilled(container: Container, fills: AnswerBefore['fills']): Container {
  if (!fills.includes(container.id) || container.already_filled !== true) return container;
  return { ...container, already_filled: false };
}

function withFillsTakenBack(space: GardenSpace, fills: AnswerBefore['fills']): GardenSpace {
  if (fills.length === 0) return space;
  return withContainersMapped(space, (container) => unfilled(container, fills));
}

export function withAnswerTakenBack(
  wire: WireSeededSeason,
  before: AnswerBefore,
): WireSeededSeason {
  const plantingsBefore = new Map(before.plantings.map((planting) => [planting.id, planting]));
  const after = new Map(before.after.map((planting) => [planting.id, planting]));
  return withSpacesMapped(wire, (space) =>
    withFillsTakenBack(takenBackSpace(space, plantingsBefore, after, before.sown), before.fills),
  );
}
