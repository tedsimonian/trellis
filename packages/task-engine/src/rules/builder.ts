import { type CuratedRange } from '@trellis/crop-schema/pure';
import {
  type Container,
  type ForecastDay,
  type ForecastSpan,
  type HeldReason,
  type Justification,
  type MeasurementUnit,
  type RainMeasuredBy,
  type Planting,
  type SlotValue,
  type TaskCandidate,
  type TaskFamily,
  type Urgency,
  containerBaseName,
  allOfGroup,
  isNumberedName,
  isPlanter,
  differenceInDays,
  formatIsoDate,
  formatMeasurement,
  hasAPlainName,
  parseIsoDate,
  takesRoom,
} from '@trellis/domain';
import { plantsPerContainerFor } from '../capacity.js';
import {
  type GenerationContext,
  type HeldCandidate,
  passDay,
  type ResolvedPlanting,
} from '../context.js';
import { containerInTheGarden } from '../container-places.js';
import { tooLateWords } from '../late-planting.js';
import { latePlantsOf } from '../too-late-plants.js';
import type { TemplateId } from '../templates.js';

const BASE_URGENCY_BY_FAMILY: Readonly<Record<TaskFamily, Urgency>> = {
  'frost.protect': 5,
  'heat.protect': 4,
  'sow.direct': 3,
  'sow.indoor': 3,
  transplant: 3,
  graft: 3,
  harvest: 3,
  acquire: 3,
  'sow.succession': 2,
  harden_off: 2,
  'water.outdoor': 2,
  'water.indoor': 2,
  'water.greenhouse': 2,
  thin: 2,
  pot_on: 2,
  support: 2,
  'prune.pinch': 2,
  pollinate: 1,
  'light.adjust': 2,
  'greenhouse.condition': 2,
  'greenhouse.vent': 3,
  'observe.confirm': 2,
  end_of_life: 1,
  'greenhouse.read': 1,
};

export interface Builder {
  readonly context: GenerationContext;
  readonly candidates: TaskCandidate[];
  readonly held: HeldCandidate[];
  readonly watering: DueWatering[];
  waterSlot: number | null;
}

export interface DueWatering {
  readonly resolved: ResolvedPlanting;
  readonly family: WateringFamily;
  readonly facts: WaterFacts;
  readonly inAPlanter: boolean;
  readonly resting?: true;
}

export type WateringFamily = 'water.outdoor' | 'water.indoor' | 'water.greenhouse';

function candidateId(
  context: GenerationContext,
  plantingId: string,
  family: TaskFamily,
  variant = '',
): string {
  return `${context.space.id}:${plantingId}:${family}${variant}:${formatIsoDate(context.at)}`;
}

export function containerLabel(context: GenerationContext, containerId: string): string {
  const container = context.space.containers.find((container) => container.id === containerId);
  return container === undefined ? containerId : containerInTheGarden(context, container);
}

export interface CandidateWindow {
  readonly start: Date;
  readonly end: Date;
}

export type DraftJustification = Omit<Justification, 'observations'> & {
  readonly observations?: readonly string[];
};

export type CandidateDraft = Omit<
  TaskCandidate,
  | 'id'
  | 'garden_space_id'
  | 'urgency'
  | 'subject_task_id'
  | 'template_id'
  | 'window_start'
  | 'window_end'
  | 'justification'
> & {
  readonly template_id: TemplateId;
  readonly urgency?: Urgency;
  readonly subject_task_id?: string;
  readonly window: CandidateWindow;
  readonly justification: DraftJustification;
};

function justificationOf({
  crop_fields,
  crop_version,
  weather_rows,
  observations = [],
  precondition,
}: DraftJustification): Justification {
  return { crop_fields, crop_version, weather_rows, observations, precondition };
}

function clampFlag(clamped: boolean | undefined): Pick<TaskCandidate, 'window_clamped_to_band'> {
  return clamped === undefined ? {} : { window_clamped_to_band: clamped };
}

/**
 * Adds a candidate to the day's list. The fields keep the order the draft gives them, with the
 * window's dates where `window` stood, because the seeded season prints candidates in that order.
 */
export function push(builder: Builder, draft: CandidateDraft, variant = ''): void {
  const { context } = builder;
  const { window, window_clamped_to_band, justification, ...fields } = draft;
  builder.candidates.push({
    ...fields,
    window_start: window.start,
    window_end: window.end,
    ...clampFlag(window_clamped_to_band),
    justification: justificationOf(justification),
    id: candidateId(context, draft.planting_id ?? 'space', draft.family, variant),
    garden_space_id: context.space.id,
    urgency: draft.urgency ?? BASE_URGENCY_BY_FAMILY[draft.family],
    subject_task_id: draft.subject_task_id ?? null,
  });
}

export interface HoldFacts {
  readonly note?: HeldReason | null;
  readonly aboutDay?: string | null;
  readonly said?: string | null;
}

export function hold(
  builder: Builder,
  family: TaskFamily,
  resolved: ResolvedPlanting,
  reason: string,
  facts: HoldFacts = {},
): void {
  builder.held.push({
    family,
    crop_slug: resolved.crop.slug,
    planting_id: resolved.planting.id,
    reason,
    said: facts.said ?? null,
    note: facts.note ?? null,
    about_day: facts.aboutDay ?? null,
  });
}

export interface WaterFacts {
  readonly cadence: number;
  readonly figureFields: readonly string[];
  readonly needOverCadence: number;
  readonly horizon: ForecastSpan;
  readonly rainFell: RainFell;
}

export interface RainFell {
  readonly mm: number;
  readonly days: number;
  readonly measuredBy: RainMeasuredBy;
}

export interface HoldDecision {
  readonly reason: string;
  readonly note: HeldReason | null;
  readonly said: string | null;
}

export function stated(context: GenerationContext, value: number, unit: MeasurementUnit): string {
  return formatMeasurement({ value, unit }, context.units);
}

export function todaysForecast(context: GenerationContext): ForecastDay | undefined {
  return context.forecast.days.on(context.today);
}

export function daysAhead(context: GenerationContext, date: string): number {
  return differenceInDays(passDay(context), parseIsoDate(date));
}

export function weatherRowKey(context: GenerationContext, date: string): string {
  return `cell:${context.forecast.cell_key}:${date}`;
}

export function containerOf(context: GenerationContext, planting: Planting): Container | undefined {
  return context.space.containers.find((row) => row.id === planting.container_id);
}

export function growsInAPlanter(context: GenerationContext, planting: Planting): boolean {
  const container = containerOf(context, planting);
  return container !== undefined && isPlanter(container.kind);
}

export function spacingSlots(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  spacing: CuratedRange | undefined,
): Record<string, SlotValue> {
  const container = containerOf(context, resolved.planting);
  if (container !== undefined && isPlanter(container.kind)) {
    return planterSlots(context, resolved, container);
  }
  return spacing === undefined ? {} : { spacing: spacing.max };
}

function planterSlots(
  context: GenerationContext,
  { crop, planting }: ResolvedPlanting,
  container: Container,
): Record<string, SlotValue> {
  const sharing = context.space.plantings.filter(
    (one) => one.container_id === container.id && takesRoom(one),
  ).length;
  const room = plantsPerContainerFor({ container, crop, sharing });
  const each = Math.min(Math.ceil(planting.quantity / container.quantity), room);
  const filled = Math.min(Math.ceil(planting.quantity / each), container.quantity);
  return {
    plants_per_container: each,
    planters_sown: filled,
    ...(container.quantity > 1
      ? { container_label: partOfPlanters(context, container, filled) }
      : {}),
  };
}

function partOfPlanters(context: GenerationContext, container: Container, filled: number): string {
  const part = plantersSown(container, filled);
  if (hasAPlainName(container) && !isNumberedName(container)) return part;
  return `${part} in ${containerInTheGarden(context, container)}`;
}

function plantersSown(container: Container, filled: number): string {
  const base = containerBaseName(container);
  if (isNumberedName(container) && filled === container.quantity) return allOfGroup(filled, base);
  return filled === 1 ? onePlanterOf(container, base) : `each of ${String(filled)} ${base}s`;
}

function onePlanterOf(container: Container, base: string): string {
  if (isNumberedName(container)) return `one of the ${base}s`;
  return hasAPlainName(container) ? `one of your ${base}s` : `one ${base}`;
}

export interface HoldWords {
  readonly reason: string;
  readonly said: string | null;
  readonly note?: HeldReason;
}

export function forTheLogAlone(reason: string): HoldWords {
  return { reason, said: null };
}

export function heldAsTooLate(
  builder: Builder,
  family: 'transplant' | 'harden_off',
  resolved: ResolvedPlanting,
): boolean {
  const late = latePlantsOf(builder.context, resolved);
  if (late === null) return false;
  hold(builder, family, resolved, tooLateWords(late.reason, late.plantOut), { note: late.reason });
  return true;
}

export function groupedBy(
  resolvedPlantings: readonly ResolvedPlanting[],
  keyOf: (planting: Planting) => string,
): readonly (readonly ResolvedPlanting[])[] {
  const groups = new Map<string, ResolvedPlanting[]>();
  for (const resolved of resolvedPlantings) {
    const key = keyOf(resolved.planting);
    const group = groups.get(key) ?? [];
    group.push(resolved);
    groups.set(key, group);
  }
  return [...groups.values()];
}
