import { z } from 'zod';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const catalogueSourceSchema = z.strictObject({
  publisher: z.string().min(1),
  title: z.string().min(1),
  url: z.url(),
  locator: z.string().min(1),
  written_for_region: z.string().min(1).nullable(),
});

function sourcedGroup<T extends z.ZodRawShape>(shape: T) {
  return z
    .strictObject({
      ...shape,
      sources: z.array(catalogueSourceSchema).min(1),
    })
    .nullable();
}

const startedAsSchema = sourcedGroup({
  methods: z.array(z.string().min(1)).min(1),
});

const placeNeedsSchema = sourcedGroup({
  sun: z.string().min(1).nullable(),
  frost: z.string().min(1).nullable(),
  heat: z.string().min(1).nullable(),
  season_length_days: z.number().nullable(),
  grows_in_container: z.boolean().nullable(),
  grows_in_ground: z.boolean().nullable(),
  grows_indoors: z.boolean().nullable(),
});

const spacingSchema = sourcedGroup({
  between_plants_cm: z.number().nullable(),
  between_rows_cm: z.number().nullable(),
});

const containerNeedSchema = sourcedGroup({
  minimum_width_cm: z.number().nullable(),
  minimum_depth_cm: z.number().nullable(),
});

const companionsSchema = sourcedGroup({
  avoid_sharing_with: z.array(z.string().min(1)),
});

const jobsSchema = sourcedGroup({
  names: z.array(z.string().min(1)).min(1),
});

const risksSchema = sourcedGroup({
  place_record_ids: z.array(z.string().min(1)),
});

export const plantRecordSchema = z.strictObject({
  id: z.string().regex(SLUG),
  names: z.strictObject({
    en: z.string().min(1),
  }),
  identity: z.strictObject({
    kind: z.enum(['generic', 'species', 'cultivar']),
    species: z.string().min(1).nullable(),
    cultivar: z.string().min(1).nullable(),
  }),
  started_as: startedAsSchema,
  place_needs: placeNeedsSchema,
  spacing: spacingSchema,
  container: containerNeedSchema,
  companions: companionsSchema,
  jobs: jobsSchema,
  risks: risksSchema,
});
export type PlantRecord = z.infer<typeof plantRecordSchema>;
