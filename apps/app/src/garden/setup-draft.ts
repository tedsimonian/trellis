import {
  climateCellSchema,
  containerKindSchema,
  containerTypeSchema,
  exposureSchema,
  greenhouseStructureSchema,
  locationSchema,
  positiveIntSchema,
  timePeriodSchema,
  timeUnitSchema,
} from '@trellis/domain';
import { z } from 'zod';

import {
  ALREADY_FILLED_ANSWERS,
  MATERIAL_ANSWERS,
  SUN_HOURS_ANSWERS,
  type OnboardingAnswers,
} from '../model/answers';
import { lineOf, type OnboardingRoute } from '../model/steps';
import type { Cursor } from './flow';

const FIRST_GARDEN_ROUTES: readonly string[] = lineOf('first-garden');

const containerEditSchema = z
  .strictObject({
    kind: containerKindSchema,
    type: containerTypeSchema.nullable(),
    material: z.enum(MATERIAL_ANSWERS).nullable(),
    depthBandId: z.string().min(1).nullable(),
    lengthBandId: z.string().min(1).nullable(),
    widthBandId: z.string().min(1).nullable(),
    alreadyFilled: z.enum(ALREADY_FILLED_ANSWERS).nullable(),
    count: z.number().int().positive(),
    name: z.string().nullable(),
  })
  .partial();

const draftSchema = z.strictObject({
  cursor: z.strictObject({
    route: z.string().refine((route) => FIRST_GARDEN_ROUTES.includes(route)),
    question: z.number().int().nonnegative(),
  }),
  town: z.string(),
  answers: z.strictObject({
    place: z.strictObject({ location: locationSchema, climate: climateCellSchema }).nullable(),
    exposure: exposureSchema.nullable(),
    greenhouseStructure: greenhouseStructureSchema.nullable(),
    containerEdits: z.record(z.string(), containerEditSchema),
    sunHours: z.enum(SUN_HOURS_ANSWERS).nullable(),
    name: z.string().nullable(),
    timeInvestment: z
      .strictObject({
        amount: positiveIntSchema,
        unit: timeUnitSchema,
        period: timePeriodSchema,
      })
      .nullable(),
    picks: z.array(z.string().min(1)),
    routes: z.array(
      z.strictObject({
        slug: z.string().min(1),
        route: z.enum(['under_cover', 'where_it_grows', 'bought_plants']),
        asked: z.boolean(),
      }),
    ),
  }),
});

export interface SetupDraft {
  readonly cursor: Cursor;
  readonly town: string;
  readonly answers: OnboardingAnswers;
}

export function draftFrom(stored: unknown): SetupDraft | null {
  const parsed = draftSchema.safeParse(stored);
  if (!parsed.success) return null;
  const { cursor, town, answers } = parsed.data;
  return {
    cursor: { route: cursor.route as OnboardingRoute, question: cursor.question },
    town,
    answers: answers as OnboardingAnswers,
  };
}
