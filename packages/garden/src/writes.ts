import { z } from 'zod';

import { absentToNull } from './nulls.js';

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;
const MAX_STARTED_AS_NOTE_CHARACTERS = 200;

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

const nullableBoolean = z
  .boolean()
  .nullable()
  .optional()
  .transform((value) => absentToNull(value));

function nullableChoice<const Choices extends readonly [string, ...string[]]>(choices: Choices) {
  return z
    .enum(choices)
    .nullable()
    .optional()
    .transform((value) => absentToNull(value));
}

const spaceFacts = {
  id: z.uuid(),
  setting: z.enum(['outdoors', 'indoors', 'greenhouse']),
  outdoor_kind: nullableChoice([
    'backyard',
    'front_yard',
    'porch',
    'balcony',
    'rooftop',
    'another_open_place',
  ]),
  greenhouse_kind: nullableChoice(['glass_house', 'lean_to', 'polytunnel']),
  name: nullableText,
};

const containerFacts = {
  id: z.uuid(),
  shape: z.enum(['round', 'long', 'square']),
  material: z.enum(['plastic', 'clay', 'terracotta', 'cement']),
  place: nullableChoice(['raised_bed', 'pallet_bed', 'in_the_ground']),
  name: nullableText,
  width: nullableNumber,
  height: nullableNumber,
  size_unit: nullableChoice(['cm', 'in']),
};

const plantingFacts = {
  id: z.uuid(),
  plant_id: z.string().min(1),
  started_as: nullableChoice(['seed', 'young_plant', 'other']),
  started_as_note: z
    .string()
    .min(1)
    .max(MAX_STARTED_AS_NOTE_CHARACTERS)
    .nullable()
    .optional()
    .transform((value) => absentToNull(value)),
};

const NOTE_WITHOUT_OTHER = {
  path: ['started_as_note'],
  message: 'A note is only allowed when started_as is other.',
};

function noteBelongsToOther(planting: {
  readonly started_as: string | null;
  readonly started_as_note: string | null;
}): boolean {
  return planting.started_as_note === null || planting.started_as === 'other';
}

export const spaceWriteSchema = z.strictObject(spaceFacts);
export type SpaceWrite = z.infer<typeof spaceWriteSchema>;

export const containerWriteSchema = z.strictObject({ ...containerFacts, space_id: z.uuid() });
export type ContainerWrite = z.infer<typeof containerWriteSchema>;

export const plantingWriteSchema = z
  .strictObject({
    ...plantingFacts,
    container_id: z.uuid(),
    catalogue_version: nullableText,
  })
  .refine(noteBelongsToOther, NOTE_WITHOUT_OTHER);
export type PlantingWrite = z.infer<typeof plantingWriteSchema>;

export const placeWriteSchema = z.strictObject({
  lookup_name: z.string().min(1),
  latitude: z.number().min(-MAX_LATITUDE).max(MAX_LATITUDE),
  longitude: z.number().min(-MAX_LONGITUDE).max(MAX_LONGITUDE),
  timezone: z.string().min(1),
  country_code: nullableText,
  admin1: nullableText,
  location_source: nullableChoice(['gps', 'manual']),
});
export type PlaceWrite = z.infer<typeof placeWriteSchema>;

export const timeWriteSchema = z.strictObject({
  amount: nullableNumber,
  unit: nullableChoice(['minute', 'hour']),
  period: nullableChoice(['day', 'week', 'once_a_week']),
});
export type TimeWrite = z.infer<typeof timeWriteSchema>;

export const gardenWriteSchema = z.strictObject({
  place: placeWriteSchema,
  time: timeWriteSchema,
  already_growing: nullableBoolean,
  garden_description: nullableText,
  spaces: z
    .array(
      z.strictObject({
        ...spaceFacts,
        containers: z.array(
          z.strictObject({
            ...containerFacts,
            plantings: z.array(
              z.strictObject(plantingFacts).refine(noteBelongsToOther, NOTE_WITHOUT_OTHER),
            ),
          }),
        ),
      }),
    )
    .min(1),
});
export type GardenWrite = z.infer<typeof gardenWriteSchema>;
export const journalAnswerWriteSchema = z.strictObject({
  task_id: z.uuid(),
  outcome: z.enum(['done', 'declined', 'not-today', 'not-yet']),
  reason: nullableText,
  note: nullableText,
});
export type JournalAnswerWrite = z.infer<typeof journalAnswerWriteSchema>;
