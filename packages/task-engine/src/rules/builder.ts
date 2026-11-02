import { type CropRecord, type CropStage } from '@trellis/crop-schema/pure';
import {
  BASE_URGENCY_BY_FAMILY,
  type Container,
  type ForecastDay,
  type ForecastSpan,
  type HeldReason,
  type MeasurementUnit,
  type Planting,
  type StageAction,
  type TaskCandidate,
  type TaskFamily,
  type Urgency,
  containerInASentence,
  differenceInDays,
  formatIsoDate,
  formatMeasurement,
  parseIsoDate,
} from '@trellis/domain';
import { type GenerationContext, type ResolvedPlanting } from '../context.js';
import { passDay } from '../context.js';

export interface HeldCandidate {
  readonly family: TaskFamily;
  readonly crop_slug: string;
  readonly planting_id: string;
  readonly reason: string;
  readonly said: string | null;
  readonly note: HeldReason | null;
  readonly about_day: string | null;
}

export interface Builder {
  readonly context: GenerationContext;
  readonly candidates: TaskCandidate[];
  readonly held: HeldCandidate[];
  readonly watering: DueWatering[];
  waterSlot: number | null;
}

export interface DueWatering {
  readonly item: ResolvedPlanting;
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

export function containerLabel(context: GenerationContext, containerId: string): string {
  const container = context.space.containers.find((held) => held.id === containerId);
  return container === undefined ? containerId : containerInASentence(container);
}

export function push(
  builder: Builder,
  candidate: Omit<TaskCandidate, 'id' | 'garden_space_id' | 'urgency' | 'subject_task_id'> & {
    urgency?: Urgency;
    subject_task_id?: string;
  },
  variant = '',
): void {
  const { context } = builder;
  builder.candidates.push({
    ...candidate,
    id: candidateId(context, candidate.planting_id ?? 'space', candidate.family, variant),
    garden_space_id: context.space.id,
    urgency: candidate.urgency ?? BASE_URGENCY_BY_FAMILY[candidate.family],
    subject_task_id: candidate.subject_task_id ?? null,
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
  item: ResolvedPlanting,
  reason: string,
  facts: HoldFacts = {},
): void {
  builder.held.push({
    family,
    crop_slug: item.crop.slug,
    planting_id: item.planting.id,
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
  return containerOf(context, planting)?.kind === 'container';
}
