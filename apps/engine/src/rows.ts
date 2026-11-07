import {
  positiveIntSchema,
  taskCandidateStatusSchema,
  taskStatusSchema,
  temperatureUnitSchema,
  timePeriodSchema,
  timeUnitSchema,
  unitSystemSchema,
  urgencySchema,
} from '@trellis/domain';
import type { RowAgreeing } from '@trellis/db/row-agreement';
import { z } from 'zod';

// PostgREST writes a `timestamptz` as an ISO 8601 string and a `date` as `YYYY-MM-DD`.
// https://postgrest.org/en/stable/references/api/resource_representation.html
const timestampSchema = z.string().min(1);

export const profileRowSchema = z.object({
  id: z.uuid(),
  timezone: z.string().min(1),
  locale: z.string().min(1),
  length_unit_system: unitSystemSchema.nullable(),
  temperature_unit: temperatureUnitSchema.nullable(),
  time_investment_amount: positiveIntSchema,
  time_investment_unit: timeUnitSchema,
  time_investment_period: timePeriodSchema,
});
export type ProfileRow = RowAgreeing<z.infer<typeof profileRowSchema>, 'profiles'>;

export const cropRowSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  published_version: z.number().int(),
  document: z.unknown(),
});
export type CropRow = RowAgreeing<z.infer<typeof cropRowSchema>, 'crops'>;

export const taskRowSchema = z.object({
  id: z.uuid(),
  garden_space_id: z.uuid(),
  planting_id: z.uuid().nullable(),
  subject_task_id: z.uuid().nullable(),
  candidate_id: z.uuid(),
  template_id: z.string().min(1),
  slot_values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  crop_version: z.number().int().nullable(),
  headline: z.string().min(1),
  card_body: z.string(),
  instructions: z.string().min(1),
  diary_headline: z.string().min(1).nullable(),
  diary_note: z.string().min(1).nullable(),
  success_criterion: z.string().min(1),
  urgency: urgencySchema,
  weather_dependent: z.boolean(),
  window_start: timestampSchema,
  window_end: timestampSchema,
  status: taskStatusSchema,
  created_at: timestampSchema,
});
export type TaskRow = RowAgreeing<z.infer<typeof taskRowSchema>, 'tasks'>;

export const taskCandidateRowSchema = z.object({
  id: z.uuid(),
  candidate_key: z.string().min(1),
  status: taskCandidateStatusSchema,
  reason: z.string().nullable(),
  template_id: z.string().min(1),
  slot_values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  urgency: urgencySchema,
  weather_dependent: z.boolean(),
  window_start: timestampSchema,
  window_end: timestampSchema,
});
export type TaskCandidateRow = RowAgreeing<
  z.infer<typeof taskCandidateRowSchema>,
  'task_candidates',
  Record<never, never>,
  'candidate_key'
>;
