import {
  calendarDaySchema,
  type TaskCandidate,
  taskFamilySchema,
  urgencySchema,
} from '@trellis/domain';
import { z } from 'zod';

const SPACE_SETTINGS = ['outdoors', 'indoors', 'greenhouse'] as const;

const STARTS = ['seed', 'young_plant'] as const;

const ANSWER_OUTCOMES = ['done', 'declined', 'not-today', 'not-yet'] as const;

export type AnswerOutcome = (typeof ANSWER_OUTCOMES)[number];

const storedSpaceSchema = z.object({
  id: z.string().min(1),
  name: z.string().nullable(),
  setting: z.enum(SPACE_SETTINGS),
});
export type StoredSpace = z.infer<typeof storedSpaceSchema>;

const storedContainerSchema = z.object({
  id: z.string().min(1),
  space_id: z.string().min(1),
  name: z.string().nullable(),
  shape: z.string(),
  material: z.string(),
});
export type StoredContainer = z.infer<typeof storedContainerSchema>;

const storedPlantingSchema = z.object({
  id: z.string().min(1),
  space_id: z.string().min(1),
  container_id: z.string().min(1),
  plant_id: z.string().min(1),
  catalogue_version: z.string().min(1),
  started_as: z.enum(STARTS).nullable(),
  added_on: calendarDaySchema,
});
export type StoredPlanting = z.infer<typeof storedPlantingSchema>;

const slotValueSchema = z.union([z.string(), z.number(), z.boolean()]);

const justificationSchema = z.object({
  crop_fields: z.array(z.string()),
  crop_version: z.number().int(),
  weather_rows: z.array(z.string()),
  observations: z.array(z.string()),
  precondition: z.string(),
});

const storedCandidateSchema: z.ZodType<TaskCandidate> = z.object({
  id: z.string().min(1),
  garden_space_id: z.string().min(1),
  planting_id: z.string().nullable(),
  subject_task_id: z.string().nullable(),
  family: taskFamilySchema,
  rule_id: z.string().min(1),
  template_id: z.string().min(1),
  slot_values: z.record(z.string(), slotValueSchema),
  urgency: urgencySchema,
  weather_dependent: z.boolean(),
  window_start: z.coerce.date(),
  window_end: z.coerce.date(),
  window_clamped_to_band: z.boolean().exactOptional(),
  justification: justificationSchema,
});

const storedTaskSchema = z.object({
  local_date: calendarDaySchema,
  job_key: z.string().min(1),
  asking: z.number().int().positive(),
  candidate: storedCandidateSchema,
  withdrawn_reason: z.string().nullable(),
  outcome: z.enum(ANSWER_OUTCOMES).nullable(),
});
export type StoredTask = z.infer<typeof storedTaskSchema>;

export const storedGardenSchema = z.object({
  person_id: z.string().min(1),
  place_name: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  timezone: z.string().nullable(),
  country_code: z.string().nullable(),
  length_unit: z.string().nullable(),
  temperature_unit: z.string().nullable(),
  spaces: z.array(storedSpaceSchema),
  containers: z.array(storedContainerSchema),
  plantings: z.array(storedPlantingSchema),
  tasks: z.array(storedTaskSchema),
});
export type StoredGarden = z.infer<typeof storedGardenSchema>;

export interface GardenPlace {
  readonly label: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly country: string;
}

const UNNAMED_PLACE = 'your garden';

const knownPlaceSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  country_code: z.string(),
});

/** Reads a name the gardener gave, and null when they gave none or left it blank. */
export function givenName(name: string | null): string | null {
  const given = name?.trim() ?? '';
  return given === '' ? null : given;
}

/**
 * Reads where a garden stands.
 *
 * @returns null until the gardener has chosen a place, because no advice can rest on a guessed one
 */
export function placeOf(garden: StoredGarden): GardenPlace | null {
  const known = knownPlaceSchema.safeParse(garden);
  if (!known.success) return null;
  const { country_code: country, ...where } = known.data;
  return { label: givenName(garden.place_name) ?? UNNAMED_PLACE, ...where, country };
}
