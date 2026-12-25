import { z } from 'zod';

import { absentToNull } from './nulls.js';

const nullableText = z
  .string()
  .min(1)
  .nullable()
  .optional()
  .transform((value) => absentToNull(value));

const nullableNumber = z
  .number()
  .nullable()
  .optional()
  .transform((value) => absentToNull(value));

export const spaceWriteSchema = z.strictObject({
  setting: z.enum(['outdoors', 'indoors', 'greenhouse']),
  outdoor_kind: nullableText,
  greenhouse_kind: nullableText,
  name: nullableText,
});
export type SpaceWrite = z.infer<typeof spaceWriteSchema>;

export const containerWriteSchema = z.strictObject({
  space_id: z.uuid(),
  shape: z.string().min(1),
  material: z.string().min(1),
  name: nullableText,
  width: nullableNumber,
  height: nullableNumber,
  size_unit: nullableText,
});
export type ContainerWrite = z.infer<typeof containerWriteSchema>;

export const plantingWriteSchema = z.strictObject({
  container_id: z.uuid(),
  plant_id: z.string().min(1),
  catalogue_version: z.string().min(1),
});
export type PlantingWrite = z.infer<typeof plantingWriteSchema>;

export const placeWriteSchema = z.strictObject({
  lookup_name: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  country_code: z.string().min(1),
});
export type PlaceWrite = z.infer<typeof placeWriteSchema>;

export const timeWriteSchema = z.strictObject({
  amount: nullableNumber,
  period: nullableText,
});
export type TimeWrite = z.infer<typeof timeWriteSchema>;

export const journalAnswerWriteSchema = z.strictObject({
  task_id: z.uuid(),
  outcome: z.enum(['done', 'declined', 'not-today', 'not-yet']),
  reason: nullableText,
  note: nullableText,
});
export type JournalAnswerWrite = z.infer<typeof journalAnswerWriteSchema>;
