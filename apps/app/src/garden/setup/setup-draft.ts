import {
  climateCellSchema,
  containerKindSchema,
  containerTypeSchema,
  exposureSchema,
  locationSchema,
  PLANTER_SIZES,
  positiveIntSchema,
  temperatureUnitSchema,
  timePeriodSchema,
  timeUnitSchema,
  unitSystemSchema,
  type UnitPreferences,
} from '@trellis/domain';
import { z } from 'zod';

import {
  ALREADY_FILLED_ANSWERS,
  GREENHOUSE_HEATED_ANSWERS,
  HOW_FAR_ALONG_ANSWERS,
  PURPOSE_ANSWERS,
  GROW_LIGHT_ANSWERS,
  SUN_HOURS_ANSWERS,
  THERMOMETER_ANSWERS,
  type OnboardingAnswers,
} from '../../model/onboarding-answers';
import { lineOf } from '../../model/steps';
import type { Cursor } from './onboarding-flow';

function without(...keys: readonly string[]): (value: unknown) => unknown {
  return (value) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).filter(([name]) => !keys.includes(name)))
      : value;
}

const containerEditSchema = z.preprocess(
  without('material'),
  z.strictObject({
    kind: containerKindSchema.exactOptional(),
    type: containerTypeSchema.nullable().exactOptional(),
    planterSize: z.enum(PLANTER_SIZES).nullable().exactOptional(),
    depthBandId: z.string().min(1).nullable().exactOptional(),
    lengthBandId: z.string().min(1).nullable().exactOptional(),
    widthBandId: z.string().min(1).nullable().exactOptional(),
    alreadyFilled: z.enum(ALREADY_FILLED_ANSWERS).nullable().exactOptional(),
    count: z.number().int().positive().exactOptional(),
    name: z.string().nullable().exactOptional(),
  }),
);

export interface SetupDraft {
  readonly cursor: Cursor;
  readonly town: string;
  readonly answers: OnboardingAnswers;
  readonly units: UnitPreferences;
}

const draftSchema: z.ZodType<SetupDraft> = z.strictObject({
  cursor: z.preprocess(
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      'route' in value &&
      value.route === 'Greenhouse'
        ? { route: 'Heated', question: 0 }
        : value,
    z.strictObject({
      route: z.enum(lineOf('first-garden')),
      question: z.number().int().nonnegative(),
    }),
  ),
  town: z.string(),
  answers: z.preprocess(
    without('window', 'greenhouseStructure'),
    z.strictObject({
      place: z.strictObject({ location: locationSchema, climate: climateCellSchema }).nullable(),
      exposure: exposureSchema.nullable(),
      greenhouseHeated: z.enum(GREENHOUSE_HEATED_ANSWERS).nullable().default(null),
      greenhouseThermometer: z.enum(THERMOMETER_ANSWERS).nullable().default(null),
      containerEdits: z.record(z.string(), containerEditSchema),
      purpose: z.enum(PURPOSE_ANSWERS).nullable().default(null),
      sunHours: z.enum(SUN_HOURS_ANSWERS).nullable(),
      growLight: z.enum(GROW_LIGHT_ANSWERS).nullable().default(null),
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
          along: z.enum(HOW_FAR_ALONG_ANSWERS).nullable(),
        }),
      ),
    }),
  ),
  units: z.strictObject({ length: unitSystemSchema, temperature: temperatureUnitSchema }),
});

export function draftFrom(stored: unknown): SetupDraft | null {
  const parsed = draftSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}
