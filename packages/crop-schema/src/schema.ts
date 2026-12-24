import {
  confidenceSchema,
  conflictResolutionSchema,
  containerKindSchema,
  cropCategorySchema,
  cropFamilySchema,
  daylengthSensitivitySchema,
  daysToMaturityBasisSchema,
  difficultySchema,
  flowerSexSchema,
  frostToleranceSchema,
  growingMediumSchema,
  growthHabitSchema,
  harvestMethodSchema,
  heatReliefSchema,
  heatStressResponseSchema,
  humidityBandSchema,
  indoorViableSchema,
  lateSowingHabitSchema,
  leafToneSchema,
  lifecycleSchema,
  pinchStyleSchema,
  plantArchetypeSchema,
  problemKindSchema,
  problemSeveritySchema,
  propagationMethodSchema,
  regionScopeSchema,
  sourceTierSchema,
  stageActionSchema,
  stageKeySchema,
  successionHabitSchema,
  sunRequirementSchema,
  supportRequiredSchema,
  taskFamilySchema,
  waterNeedSchema,
  type Confidence,
  type SuccessionHabit,
} from '@trellis/domain';
import { z } from 'zod';

import { findFolkMeasure, folkMeasureMessage } from './folk-measures.js';
import { findHardcodedUnit, hardcodedUnitMessage } from './unit-tokens.js';

const TIER_1 = 1;

export const GARDENER_PROSE = 'gardener prose';

function gardenerProse() {
  return z
    .string()
    .min(1)
    .superRefine((text, ctx) => {
      const folk = findFolkMeasure(text);
      if (folk !== null) ctx.addIssue({ code: 'custom', message: folkMeasureMessage(folk) });
      const unit = findHardcodedUnit(text);
      if (unit !== null) ctx.addIssue({ code: 'custom', message: hardcodedUnitMessage(unit) });
    })
    .describe(GARDENER_PROSE);
}

export const REQUIRED_SOURCES_PER_FIELD_GROUP = 3;

export const rangeSchema = z
  .strictObject({ min: z.number(), max: z.number() })
  .refine((range) => range.min <= range.max, { message: 'min must not exceed max' });
export type CuratedRange = z.infer<typeof rangeSchema>;

export const sourceSchema = z.strictObject({
  tier: sourceTierSchema,
  publisher: z.string().min(1),
  title: z.string().min(1),
  url: z.url(),
  read_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  curator: z.string().min(1),
  locator: z.string().min(1),
});
export type CropSource = z.infer<typeof sourceSchema>;

export const conflictSchema = z.strictObject({
  field: z.string().min(1),
  resolution: conflictResolutionSchema,
  note: z.string().min(1),
});

const PROVENANCE_SHAPE = {
  confidence: confidenceSchema,
  field_confidence: z.record(z.string(), confidenceSchema).default({}),
  sources: z.array(sourceSchema),
  conflicts: z.array(conflictSchema).default([]),
};

type Provenance = z.output<z.ZodObject<typeof PROVENANCE_SHAPE>>;

/**
 * Narrows a field group to its provenance, which Zod cannot resolve while the group's shape is
 * still a type parameter.
 */
function provenanceOf(group: object): Provenance {
  return group as Provenance;
}

function withProvenance<T extends z.ZodRawShape>(shape: T) {
  return z.strictObject({ ...shape, ...PROVENANCE_SHAPE }).superRefine((raw, ctx) => {
    const group = provenanceOf(raw);
    if (group.sources.length < REQUIRED_SOURCES_PER_FIELD_GROUP) {
      ctx.addIssue({
        code: 'custom',
        path: ['sources'],
        message: `A field group needs ${REQUIRED_SOURCES_PER_FIELD_GROUP} independent references and has ${String(group.sources.length)}.`,
      });
    }
    if (!group.sources.some((source) => source.tier === TIER_1)) {
      ctx.addIssue({
        code: 'custom',
        path: ['sources'],
        message:
          'A field group needs at least one tier 1 reference, meaning a national or state agricultural authority.',
      });
    }
    for (const [field, confidence] of Object.entries(group.field_confidence)) {
      if (CONFIDENCE_RANK[confidence] < CONFIDENCE_RANK[group.confidence]) {
        ctx.addIssue({
          code: 'custom',
          path: ['field_confidence', field],
          message: `A field override may only narrow the group, never widen it. The group is ${group.confidence} and the override claims ${confidence}.`,
        });
      }
    }
  });
}

export const CONFIDENCE_RANK: Readonly<Record<Confidence, number>> = { high: 0, medium: 1, low: 2 };

export function fieldConfidence(
  group: {
    readonly confidence: Confidence;
    readonly field_confidence: Readonly<Record<string, Confidence>>;
  },
  field: string,
): Confidence {
  return group.field_confidence[field] ?? group.confidence;
}

const HEX_COLOUR = /^#[0-9A-F]{6}$/;

export const appearanceSchema = z.strictObject({
  archetype: plantArchetypeSchema,
  leaf: leafToneSchema,
  crop_part: z.string().regex(HEX_COLOUR, 'a colour is six upper-case hex digits, such as #8E3B6B'),
});

export const suitabilitySchema = withProvenance({
  sun_requirement: sunRequirementSchema,
  sun_hours_min: z.number().min(0).max(24),
  frost_tolerance: frostToleranceSchema,
  container_suitable: z.boolean(),
  container_depth_min_cm: z.number().positive().optional(),
  container_volume_min_l: z.number().positive().optional(),
  container_kinds: z.array(containerKindSchema),
  indoor_viable: indoorViableSchema,
  daylength_sensitivity: daylengthSensitivitySchema,
  support_required: supportRequiredSchema,
});

export const mediumSchema = withProvenance({
  media: z.array(growingMediumSchema).min(1),
  ph: rangeSchema.optional(),
});

export const sowingSchema = withProvenance({
  propagation_methods: z.array(propagationMethodSchema).min(1),
  succession_habit: successionHabitSchema,
  succession_interval_days: rangeSchema.optional(),
  sow_outdoor_weeks_relative_to_last_frost: rangeSchema.optional(),
  late_sowing_habit: lateSowingHabitSchema,
  autumn_sowing_overwinters_from_zone: z.number().int().optional(),
  sow_indoor_weeks_before_transplant: rangeSchema.optional(),
  transplant_weeks_relative_to_last_frost: rangeSchema.optional(),
  plant_weeks_relative_to_last_frost: rangeSchema.optional(),
  plant_weeks_relative_to_first_frost: rangeSchema.optional(),
  plant_depth_mm: rangeSchema.optional(),
  planting_piece: gardenerProse().optional(),
  soil_temp_germination_min_c: z.number().optional(),
  soil_temp_germination_optimal_c: rangeSchema.optional(),
  soil_temp_germination_max_c: z.number().optional(),
  sow_depth_mm: rangeSchema,
  germination_days: rangeSchema,
  hardening_off_days: rangeSchema.optional(),
  days_to_maturity: rangeSchema,
  days_to_maturity_basis: daysToMaturityBasisSchema,
  sow_spacing_cm: rangeSchema.optional(),
  spacing_in_row_cm: rangeSchema.optional(),
  row_spacing_cm: rangeSchema.optional(),
  block_spacing_cm: rangeSchema.optional(),
}).superRefine((sowing, ctx) => {
  checkSuccessionShape(sowing, ctx);
});

function checkSuccessionShape(
  sowing: {
    succession_habit: SuccessionHabit;
    succession_interval_days?: CuratedRange | undefined;
  },
  ctx: z.RefinementCtx,
): void {
  const stated = sowing.succession_interval_days !== undefined;
  if (sowing.succession_habit === 'interval' && !stated) {
    ctx.addIssue({
      code: 'custom',
      path: ['succession_interval_days'],
      message:
        'A crop sown in succession must state the gap between sowings. Without it the scheduler knows the crop repeats and has no date to repeat on.',
    });
  }
  if (sowing.succession_habit === 'single_sowing' && stated) {
    ctx.addIssue({
      code: 'custom',
      path: ['succession_interval_days'],
      message:
        'A crop sown once a season must not state a succession interval. Set succession_habit to interval, or take the interval out.',
    });
  }
}

export const waterSchema = withProvenance({
  water_need: waterNeedSchema,
  water_mm_per_week: rangeSchema,
  water_l_per_plant_per_watering: z.number().positive().optional(),
  consistency_faults: z.array(z.string().min(1)).default([]),
});

export const harvestSchema = withProvenance({
  harvest_method: harvestMethodSchema,
  harvest_window_days: rangeSchema,
  ripeness_cues: z.array(gardenerProse()).min(1),
  overripe_cost: gardenerProse().optional(),
});

export const trainingSchema = withProvenance({
  growth_habit: growthHabitSchema.optional(),
  pinch_style: pinchStyleSchema,
});

export const heatSchema = withProvenance({
  response: heatStressResponseSchema,
  day_max_temp_c: rangeSchema,
  night_min_temp_c: rangeSchema.optional(),
  stages_at_risk: z.array(stageKeySchema).min(1),
  relief: z.array(heatReliefSchema).min(1),
});

export const stageEntryConditionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('task_completed'), family: taskFamilySchema }),
  z.strictObject({
    kind: z.literal('user_observation'),
    prompt: gardenerProse(),
  }),
  z.strictObject({ kind: z.literal('elapsed_days'), days: z.number().positive() }),
  z.strictObject({
    kind: z.literal('date_relative_to_frost'),
    weeks_after_last_frost: z.number().optional(),
    weeks_after_first_frost: z.number().optional(),
  }),
  z.strictObject({ kind: z.literal('soil_temp_reached'), soil_temp_c: z.number() }),
  z.strictObject({ kind: z.literal('photoperiod_reached'), daylight_hours: z.number() }),
]);

export const stageSchema = z.strictObject({
  stage_key: stageKeySchema,
  entry_condition: stageEntryConditionSchema,
  entry_condition_direct_sown: stageEntryConditionSchema.optional(),
  typical_duration_days: rangeSchema.optional(),
  water_mm_per_week: z.number().positive().optional(),
  frost_tolerance_at_stage: frostToleranceSchema,
  task_cadence_days: z.number().positive().optional(),
  actions: z.array(stageActionSchema).default([]),
  recurring: z.boolean().default(false),
  year_index: z.number().int().positive().nullable().default(1),
});

export const greenhouseTargetSchema = z
  .strictObject({
    stage_key: stageKeySchema,
    air_temp_day_c: rangeSchema,
    air_temp_night_c: rangeSchema,
    damage_temp_min_c: z.number(),
    humidity_band: humidityBandSchema,
    light_requirement: sunRequirementSchema,
    daily_light_hours_min: z.number().min(0).max(24),
    ventilation_trigger_temp_c: z.number(),
    confidence: confidenceSchema,
  })
  .refine((target) => target.damage_temp_min_c <= target.air_temp_night_c.min, {
    message: 'The damage temperature must sit at or below the bottom of the night band.',
  });

export const greenhouseSchema = z.strictObject({
  targets: z.array(greenhouseTargetSchema).default([]),
  sources: z.array(sourceSchema).default([]),
  conflicts: z.array(conflictSchema).default([]),
  notes_template_id: z.string().min(1).optional(),
});

export const perennialSchema = z.strictObject({
  years_to_first_harvest: rangeSchema,
  productive_life_years: rangeSchema.optional(),
  hardiness_zone_min: z.number().int().optional(),
  hardiness_zone_max: z.number().int().optional(),
  chill_hours_required: rangeSchema.optional(),
  winter_protection: z.string().min(1).optional(),
  dormancy_entry: z.string().min(1).optional(),
  annual_cycle_anchor: z.string().min(1).optional(),
  pollination_requirement: z.string().min(1).optional(),
  confidence: confidenceSchema,
  sources: z.array(sourceSchema),
});

export const problemSchema = z.strictObject({
  kind: problemKindSchema,
  name: z.string().min(1),
  eppo_code: z.string().min(1).optional(),
  symptoms: z.array(gardenerProse()).min(1),
  stages_affected: z.array(stageKeySchema).default([]),
  conditions_that_favour_it: gardenerProse().optional(),
  response_template_id: z.string().min(1).optional(),
  severity: problemSeveritySchema,
});

export const regionalOverrideSchema = z.strictObject({
  scope: regionScopeSchema,
  key: z.string().min(1),
  field: z.string().min(1),
  note: z.string().min(1),
  sources: z.array(sourceSchema).min(1),
});

export const cropRecordSchema = z.strictObject({
  slug: z.string().regex(/^[a-z][a-z0-9-]*$/),
  version: z.number().int().positive(),
  common_name: z.string().min(1),
  regional_names: z.record(z.string().regex(/^[A-Z]{2}$/), z.string().min(1)).optional(),
  scientific_name: z.string().min(1),
  gbif_usage_key: z.number().int().positive().optional(),
  crop_family: cropFamilySchema,
  crop_category: cropCategorySchema,
  lifecycle: lifecycleSchema,
  difficulty: difficultySchema,
  flower_sexes: z.array(flowerSexSchema).min(1),
  appearance: appearanceSchema,
  suitability: suitabilitySchema,
  medium: mediumSchema,
  sowing: sowingSchema,
  water: waterSchema,
  harvest: harvestSchema,
  training: trainingSchema.nullable().default(null),
  heat: heatSchema.nullable().default(null),
  stages: z.array(stageSchema).min(1),
  greenhouse: greenhouseSchema.default({ targets: [], sources: [], conflicts: [] }),
  perennial: perennialSchema.nullable().default(null),
  problems: z.array(problemSchema).default([]),
  regional_overrides: z.array(regionalOverrideSchema).default([]),
  last_reviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type CropRecord = z.infer<typeof cropRecordSchema>;

export const PROVENANCE_GROUPS = [
  'suitability',
  'medium',
  'sowing',
  'water',
  'harvest',
  'training',
  'heat',
] as const;

export type ProvenanceGroupKey = (typeof PROVENANCE_GROUPS)[number];

export type ProvenanceGroup = NonNullable<CropRecord[ProvenanceGroupKey]>;

export interface NamedProvenanceGroup {
  readonly key: ProvenanceGroupKey;
  readonly group: ProvenanceGroup;
}

const PLANTING_STOCK_METHODS: readonly string[] = ['tuber', 'set', 'bulb', 'crown'];

/**
 * Reports whether the crop is planted as pieces, cloves, sets or crowns rather than sown as seed.
 */
export function startsFromPlantingStock(crop: CropRecord): boolean {
  return crop.sowing.propagation_methods.some((method) => PLANTING_STOCK_METHODS.includes(method));
}

export function provenanceGroupsOf(crop: CropRecord): readonly NamedProvenanceGroup[] {
  return PROVENANCE_GROUPS.flatMap((key) => {
    const group = crop[key];
    return group === null ? [] : [{ key, group }];
  });
}
export type CropStage = z.infer<typeof stageSchema>;
export type StageEntryCondition = z.infer<typeof stageEntryConditionSchema>;
export type CropHeat = z.infer<typeof heatSchema>;
export type GreenhouseTarget = z.infer<typeof greenhouseTargetSchema>;
