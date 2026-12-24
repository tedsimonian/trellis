import { sourceSchema } from '@trellis/crop-schema/pure';
import { z } from 'zod';

export const LOCAL_ADVICE_KIND_VALUES = ['insect', 'disease', 'wildlife'] as const;
export type LocalAdviceKind = (typeof LOCAL_ADVICE_KIND_VALUES)[number];
export const localAdviceKindSchema = z.enum(LOCAL_ADVICE_KIND_VALUES);

export const LOCAL_ADVICE_STANDING_VALUES = ['present', 'not_reported'] as const;
export const localAdviceStandingSchema = z.enum(LOCAL_ADVICE_STANDING_VALUES);

const TIER_ONE = 1;

export const localAdviceSourceSchema = sourceSchema.refine((source) => source.tier === TIER_ONE, {
  message: 'Local advice is curated from tier 1 sources only.',
});

export const localAdviceMatchSchema = z
  .strictObject({
    climate_cell: z.boolean().default(false),
    admin1: z.string().min(1).optional(),
    country: z.boolean().default(false),
  })
  .refine((match) => match.climate_cell || match.admin1 !== undefined || match.country, {
    message: 'A place must match a climate cell, an admin1, a country, or a combination.',
  });

export const localAdviceFactSchema = z.strictObject({
  kind: localAdviceKindSchema,
  name: z.string().min(1),
  scientific_name: z.string().min(1).optional(),
  standing: localAdviceStandingSchema,
  fact: z.string().min(1),
  crops: z.array(z.string().min(1)).default([]),
  sources: z.array(localAdviceSourceSchema).min(1),
});
export type LocalAdviceFact = z.infer<typeof localAdviceFactSchema>;

export const localAdvicePlaceSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9._-]*$/),
  label: z.string().min(1),
  cell_key: z
    .string()
    .regex(/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/)
    .optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  country: z.string().length(2),
  admin1: z.string().min(1).optional(),
  match: localAdviceMatchSchema,
  facts: z.array(localAdviceFactSchema).min(1),
});
export type LocalAdvicePlace = z.infer<typeof localAdvicePlaceSchema>;

export interface LocalAdvicePlaceAt {
  readonly latitude: number;
  readonly longitude: number;
  readonly country: string;
  readonly admin1?: string | undefined;
}

export interface LocalAdvice {
  readonly cell_key: string;
  readonly sources_thin: boolean;
  readonly insects: readonly LocalAdviceFact[];
  readonly diseases: readonly LocalAdviceFact[];
  readonly wildlife: readonly LocalAdviceFact[];
}
