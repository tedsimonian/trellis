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

/** The tier a field group must reach at least once. See the citation gate below. */
const TIER_1 = 1;

/**
 * A curated string the gardener reads, rather than one a curator or the engine
 * reads.
 *
 * Two amendments apply to every one of them. A5: no folk measures, and every
 * dimension stated as a number with a unit. A6: that unit is never hardcoded,
 * because the gardener chooses whether they read millimetres or inches, so a
 * measurement is written `{{12.7 mm}}` and the conversion layer states it. The
 * gates live here because this prose is in YAML, which ESLint never reads. Their
 * siblings are the `no-restricted-syntax` rules over the task-engine template
 * catalogue and the phone app, and each pair reads the same vocabulary file, so
 * neither can drift.
 *
 * Anything a curator reads, such as a conflict note or a source locator, is
 * deliberately not gated: it explains the record rather than instructing a
 * gardener, and it has to be able to say what a source got wrong in the units
 * that source used.
 */
function gardenerProse() {
  return z
    .string()
    .min(1)
    .superRefine((text, ctx) => {
      const folk = findFolkMeasure(text);
      if (folk !== null) ctx.addIssue({ code: 'custom', message: folkMeasureMessage(folk) });
      const unit = findHardcodedUnit(text);
      if (unit !== null) ctx.addIssue({ code: 'custom', message: hardcodedUnitMessage(unit) });
    });
}

/** How many independent references every field group needs. */
export const REQUIRED_SOURCES_PER_FIELD_GROUP = 3;

/**
 * A curated range.
 *
 * Ranges rather than points, everywhere two sources disagree. Widening is
 * honest and a point is a false precision the engine would then reason over as
 * though it were exact. Averaging is forbidden outright: two sources saying 22
 * and 30 do not justify a record saying 26, because nobody said 26, and
 * synthesising a value no source states is generating plant data whether a
 * model does it or a person does.
 */
export const rangeSchema = z
  .strictObject({ min: z.number(), max: z.number() })
  .refine((range) => range.min <= range.max, { message: 'min must not exceed max' });
export type CuratedRange = z.infer<typeof rangeSchema>;

/**
 * One reference behind one field group.
 *
 * A locator and never a quotation. Facts are not copyrightable and expression
 * is, so the record stores the number and where it came from. That is what
 * every gardening book author has always done, and it is also why scraping is
 * neither needed nor recommended.
 */
export const sourceSchema = z.strictObject({
  tier: sourceTierSchema,
  publisher: z.string().min(1),
  title: z.string().min(1),
  url: z.url(),
  read_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  curator: z.string().min(1),
  /** Where in the source the value is, such as "Table 2, spring vegetables". */
  locator: z.string().min(1),
});
export type CropSource = z.infer<typeof sourceSchema>;

/** A disagreement between sources and how it was settled. */
export const conflictSchema = z.strictObject({
  field: z.string().min(1),
  resolution: conflictResolutionSchema,
  note: z.string().min(1),
});

/** The provenance fields added to every field group, before the gate is applied. */
const PROVENANCE_SHAPE = {
  confidence: confidenceSchema,
  field_confidence: z.record(z.string(), confidenceSchema).default({}),
  sources: z.array(sourceSchema),
  conflicts: z.array(conflictSchema).default([]),
};

/** The provenance every field group carries, on its own. */
type Provenance = z.output<z.ZodObject<typeof PROVENANCE_SHAPE>>;

/**
 * Reads the provenance fields off a parsed field group.
 *
 * The schema below guarantees the fields are present, but TypeScript cannot see
 * that through a generic shape: Zod's output type stays an unresolved mapped
 * type while `T` is still a type parameter. Narrowing happens here, in one
 * place, rather than at every read inside the check.
 */
function provenanceOf(group: object): Provenance {
  return group as Provenance;
}

/**
 * The citation gate, applied to every field group.
 *
 * Three independent references, at least one of them tier 1. Independent means
 * not derived from each other: two bulletins that both cite the same source are
 * one reference. This is what replaces the horticulturist the project does not
 * have, and it is deliberately a hard gate rather than a warning, because
 * backfilling citations onto forty crops later is worse than writing them once.
 *
 * `field_confidence` narrows the group's confidence for one named field.
 *
 * Plan section 7.6 puts confidence on the group, and plan section 5.3 has the
 * validator reject a candidate that cites a low-confidence group. Those two do
 * not meet in the middle: a justification names individual fields, so one
 * unsourced number drags down every other field in its group and blocks tasks
 * that never touched it. Cherry tomato is the case that proved it. Its sowing
 * group is well supported except for `days_to_maturity`, which no consulted
 * tier 1 source publishes, and a group-wide `low` would have blocked the
 * sowing window as well. The override keeps the mechanism and stops it
 * over-reaching. A field may only be narrowed, never widened.
 *
 * @param shape - The field group's own fields.
 * @returns The group's schema, with provenance attached and the gate applied.
 */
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

/**
 * Confidence as a comparable number, most supported first.
 *
 * The enumeration is declared ordered, and this is that order made usable so
 * the schema and the validator can both ask "is this weaker than that" without
 * either of them restating the scale.
 */
export const CONFIDENCE_RANK: Readonly<Record<Confidence, number>> = { high: 0, medium: 1, low: 2 };

/**
 * The effective confidence of one named field.
 *
 * @param group - Any field group carrying provenance.
 * @param field - The field name as it appears in a justification.
 * @returns The narrower of the group's confidence and any override for the field.
 */
export function fieldConfidence(
  group: {
    readonly confidence: Confidence;
    readonly field_confidence: Readonly<Record<string, Confidence>>;
  },
  field: string,
): Confidence {
  return group.field_confidence[field] ?? group.confidence;
}

/**
 * A colour written the way the design system writes one: six upper-case digits.
 *
 * The design system publishes every colour as a plain hex string, because a
 * `StyleSheet` and a `react-native-svg` fill both take one and React Native
 * supports neither `color-mix` nor `oklch`. Three digits and a lower-case form
 * are refused rather than normalised, so two records cannot state the same
 * colour in two spellings.
 */
const HEX_COLOUR = /^#[0-9A-F]{6}$/;

/**
 * How the crop is drawn in the garden plot: one shape and two colours.
 *
 * Uncited on purpose, and it sits beside `flower_sexes` for the same reason: no
 * extension source publishes what a plant looks like from above, so a citation
 * here would be a reference to a document that does not say this. It is still a
 * fact about the species rather than a preference, which is what keeps it on the
 * record instead of in a table inside the app.
 *
 * Eleven silhouettes carry every crop, so two crops of the same archetype are the
 * same drawing and colour is the only thing left to tell them apart. That is the
 * design system's own mitigation for reusing a shape, and it needs both fields:
 * a beetroot and a radish are one silhouette in two colours, and without these
 * they are one silhouette in one colour. Captain's decision, 2026-08-10.
 *
 * The two fields answer different questions and are therefore shaped
 * differently. `leaf` is a step of a ramp the design system already publishes,
 * so it is a closed vocabulary and a crop may not invent a green. `crop_part` is
 * the colour of the thing a gardener lifts, picks or cuts, which no palette of
 * seventeen tones can carry for forty crops, so it is a hex on the record. That
 * is the shape the density card specifies, and it is not a licence to write a
 * hex anywhere else.
 */
export const appearanceSchema = z.strictObject({
  /** Which of the eleven drawn silhouettes stands for this crop. */
  archetype: plantArchetypeSchema,
  /** Which step of the earth palette's leaf ramp this crop's foliage sits on. */
  leaf: leafToneSchema,
  /**
   * The colour of the part that is harvested, as a real one on a real plant.
   *
   * Taken from the plant and never from the plate: a beetroot's root is deep
   * magenta because that is what comes out of the ground. Where the design
   * system already draws this crop, it is that drawing's own colour, because the
   * earth palette's fruit and root tones were taken from a tomato and a radish
   * in the first place.
   */
  crop_part: z.string().regex(HEX_COLOUR, 'a colour is six upper-case hex digits, such as #8E3B6B'),
});

/** What the plant needs from a space, which drives recommendation and the difficulty warning. */
export const suitabilitySchema = withProvenance({
  sun_requirement: sunRequirementSchema,
  /**
   * Hours of direct sun the crop needs. Where no source states hours for this
   * crop, this is the floor of the `sun_requirement` band, and the consistency
   * linter enforces that the two agree.
   */
  sun_hours_min: z.number().min(0).max(24),
  frost_tolerance: frostToleranceSchema,
  container_suitable: z.boolean(),
  /** Usable rooting depth the crop needs. A hard gate at recommendation time. */
  container_depth_min_cm: z.number().positive().optional(),
  container_volume_min_l: z.number().positive().optional(),
  container_kinds: z.array(containerKindSchema),
  indoor_viable: indoorViableSchema,
  daylength_sensitivity: daylengthSensitivitySchema,
  support_required: supportRequiredSchema,
});

/**
 * What the crop is grown in, which is the fill and not the container.
 *
 * A separate group from `suitability` because it answers a different question
 * and carries its own three references: `suitability` says how big a container
 * has to be and this says what goes in it. The two were conflated once already,
 * when "fill" on the container spec card was read as the container's volume,
 * and the captain settled on 2026-08-09 that fill means the growing medium.
 *
 * The need this serves is rated crop-dies-if-unmet. A container gardener who
 * fills a pot with garden soil loses the crop to compaction, and until this
 * group existed nothing in the product could say so.
 *
 * Feeding and composting are deliberately absent. What a gardener adds to the
 * medium through the season is a schedule rather than a fact about the crop, so
 * it is scoped before it is built rather than folded in here.
 */
export const mediumSchema = withProvenance({
  /**
   * The media this crop grows in. An allow-list, exactly like
   * `container_kinds`: a medium the crop does not name is never offered, and
   * why it is excluded is the enumeration's own rationale.
   */
  media: z.array(growingMediumSchema).min(1),
  /**
   * The pH band the sources publish for this crop. Absent where none does,
   * because a pH nobody stated would be the clearest possible invented figure.
   */
  ph: rangeSchema.optional(),
});

/**
 * How the crop is started and how long it takes.
 *
 * Every date-shaped field is an offset from a local frost date or a soil
 * temperature threshold, never a calendar month. One record then serves every
 * temperate region and adding a country costs no crop-data work at all, where a
 * calendar-per-zone approach costs a hand-curated cell per crop per zone.
 * Retrofitting this later would mean rewriting every record.
 */
export const sowingSchema = withProvenance({
  propagation_methods: z.array(propagationMethodSchema).min(1),
  /**
   * Whether this crop is sown once a season or sown again through its window.
   *
   * Required, and answered on every record. A crop that is not sown in
   * succession says so with `single_sowing` rather than by leaving a field out,
   * because the two are different claims: one is a fact about the plant that a
   * curator checked, and the other is a gap nobody has looked at yet. The engine
   * has to tell them apart, and a missing value cannot.
   *
   * It lives in this group rather than in one of its own because it answers the
   * question this group already answers, which is how the crop is started. The
   * scheduler reads it beside `sow_outdoor_weeks_relative_to_last_frost` and
   * `days_to_maturity`, both of which are here, and a source that publishes the
   * interval is a source about sowing.
   */
  succession_habit: successionHabitSchema,
  /**
   * The gap between one sowing and the next, in days.
   *
   * Present only where `succession_habit` is `interval`, and absent otherwise,
   * which the check below enforces. Curated per crop and never derived: it is
   * not days to maturity divided by anything, because what decides it is how
   * long the crop stays good in the ground rather than how long it takes to get
   * there. A range, because sources disagree and widening is honest.
   */
  succession_interval_days: rangeSchema.optional(),
  /** Negative is before the last spring frost. Absent where the crop is never direct sown. */
  sow_outdoor_weeks_relative_to_last_frost: rangeSchema.optional(),
  /**
   * Whether there is a second sowing after the curated band above has shut.
   *
   * Required, and answered on every record, for the reason `succession_habit`
   * is: "this crop has no late sowing" is a fact a curator checked, and a field
   * nobody has filled in is not. The engine has to tell them apart, and until
   * this field existed it could not, so it derived a late window for every crop
   * alike off the same arithmetic. That is agronomic advice, and where it lives
   * is the whole point of the field.
   *
   * It sits in this group because it answers the question this group already
   * answers, which is when the crop is started, and because both figures the
   * late window is dated from are here: `days_to_maturity` and the basis it is
   * counted from. The offset is not restated, because it can be read.
   */
  late_sowing_habit: lateSowingHabitSchema,
  /**
   * How long before it is set out the seed is started under cover.
   *
   * Stated relative to transplanting rather than to the last frost, because
   * that is what sources publish. Combining it with
   * `transplant_weeks_relative_to_last_frost` to get a weeks-before-frost
   * figure is arithmetic the engine does, so the record never has to state a
   * number no source published.
   */
  sow_indoor_weeks_before_transplant: rangeSchema.optional(),
  /** When the plant is set out, relative to the last spring frost. */
  transplant_weeks_relative_to_last_frost: rangeSchema.optional(),
  /** The soil temperature at or above which germination is possible at all. */
  soil_temp_germination_min_c: z.number().optional(),
  /** The band sources call optimum. A range, because sources publish a band. */
  soil_temp_germination_optimal_c: rangeSchema.optional(),
  sow_depth_mm: rangeSchema,
  germination_days: rangeSchema,
  /** How many days of gradual outdoor exposure before an indoor-raised plant is set out. */
  hardening_off_days: rangeSchema.optional(),
  days_to_maturity: rangeSchema,
  days_to_maturity_basis: daysToMaturityBasisSchema,
  /**
   * How far apart the seed goes at sowing time, in centimetres.
   *
   * The task detail card asks for two spacings and calls them "How far apart"
   * and "Thin to". This is the first of the two: the gap between one seed and
   * the next along the line, before anything has come up. It is not the gap the
   * plants end at, and for a crop that is thinned the two are far apart. A
   * gardener sowing radish drops a seed every 2.5 cm and thins to as much as
   * 10 cm later, so publishing the thinning figure at sowing time would have
   * them sow four times too thinly and lose most of the row.
   *
   * Optional, because a source that states only one spacing has not stated
   * this one. Several extension services publish a seeding rate instead, such
   * as four to five seeds per foot or eight to 10 seeds per inch, and a rate is
   * not a distance: turning one into the other is arithmetic no source
   * published, which is exactly what `rangeSchema` exists to refuse. Where no
   * consulted source states a distance the field is absent and the record's
   * `conflicts` block says which sources were read and what they gave instead.
   *
   * It only means anything where `propagation_methods` includes `direct_sow`,
   * which the consistency linter enforces, because a crop that is only ever
   * started under cover is never sown along a line in the ground.
   */
  sow_spacing_cm: rangeSchema.optional(),
  /**
   * How far apart the plants stand once they are established, in centimetres.
   *
   * The second of the task detail card's two spacings, which it labels "Thin
   * to", and the figure the container spec card draws as "Spacing ... between
   * plants". The name stays `spacing_in_row_cm` because the design system's own
   * container spec card names this field in code, and because the figure is
   * reached two ways: by thinning for a crop that is direct sown, and by how
   * far apart the plants are set for one that is transplanted. Cherry tomato is
   * the second case and carries no thinning at all.
   *
   * Never below `sow_spacing_cm`, which the consistency linter enforces:
   * thinning only ever takes plants out of a row, so the gap can widen and
   * never narrow.
   */
  spacing_in_row_cm: rangeSchema.optional(),
}).superRefine((sowing, ctx) => {
  checkSuccessionShape(sowing, ctx);
});

/**
 * The two succession fields have to say the same thing.
 *
 * An `interval` crop with no interval would leave the scheduler with a habit it
 * cannot act on, and a `single_sowing` crop carrying one would leave two fields
 * disagreeing about whether the crop is sown again, with nothing to say which
 * of them the engine should believe. Both are shape errors rather than
 * plausibility errors, so they are rejected here rather than reported by the
 * consistency linter.
 */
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

/**
 * Water, in a unit comparable to forecast precipitation.
 *
 * Millimetres per week so it can be set against rainfall directly, plus a
 * per-plant volume for containers where millimetres are meaningless.
 */
export const waterSchema = withProvenance({
  water_need: waterNeedSchema,
  water_mm_per_week: rangeSchema,
  water_l_per_plant_per_watering: z.number().positive().optional(),
  /**
   * What uneven watering does to this crop, named as the faults it produces.
   *
   * The two faults that cost a beginner a tomato, blossom end rot and split
   * fruit, are watering faults that look like diseases, and a gardener who
   * reads them as diseases goes looking for something to spray. Nothing in the
   * record could say so until this field existed: the problems list describes
   * what the damage looks like after it has happened, and this is what lets the
   * watering task state the cause while the water is still going on.
   *
   * Each entry names a problem on this same record, which the consistency
   * linter enforces, so the field cannot drift into a second description of a
   * fault the record already carries. Empty is the ordinary case and means the
   * sources consulted state no such fault for this crop.
   */
  consistency_faults: z.array(z.string().min(1)).default([]),
});

export const harvestSchema = withProvenance({
  harvest_method: harvestMethodSchema,
  harvest_window_days: rangeSchema,
  /**
   * What a ready one looks like, in the order a gardener checks them.
   *
   * Required, because a product that says when to expect fruit and never what
   * ripe looks like has told the gardener the easy half. Colour alone is wrong
   * for several of these crops: a courgette is picked at a length, a winter
   * squash at a rind that resists a fingernail, a radish at a diameter. The
   * cues are curated per crop for that reason and there is no general rule to
   * fall back on.
   *
   * They are written for the fuller instruction rather than for a task card.
   * The card states that the crop is ready and the cues state how to judge each
   * fruit, which is more than a card can hold and exactly what the detail view
   * is for.
   */
  ripeness_cues: z.array(gardenerProse()).min(1),
  /**
   * What leaving it past that costs, where a source states a cost.
   *
   * Absent where none does. On a crop picked once it is usually quality; on a
   * summer squash it is the rest of the crop, because a fruit left to grow
   * large stops the plant setting any more. That is the single fact most likely
   * to end a beginner's courgette harvest, and it belongs beside the cue that
   * says when to pick rather than in a problem the gardener reads afterwards.
   */
  overripe_cost: gardenerProse().optional(),
});

/**
 * How the plant is held up and cut back, on the crops that are trained at all.
 *
 * Null on every crop that is not, which is most of them. It is a group of its
 * own rather than two more fields on `suitability` because it answers a
 * different question with different references: `suitability` says what the
 * plant needs from a space, and this says what the gardener does to the plant
 * once it is in one.
 *
 * The need it serves is the one a beginner has never heard of. A shoot forms in
 * the V where each leaf meets the main stem of a cordon tomato, and nothing in
 * the product could name it until this group existed. It is a crop-record fact
 * and not a rule about tomatoes, because the same common name covers a plant
 * that is pinched and a plant that must not be.
 */
export const trainingSchema = withProvenance({
  /**
   * Whether the plant keeps extending or stops at a size. Absent on a crop the
   * distinction does not describe, such as a herb.
   */
  growth_habit: growthHabitSchema.optional(),
  pinch_style: pinchStyleSchema,
});

/**
 * What a run of hot days does to this crop, and what the gardener does about it.
 *
 * The mirror of `suitability.frost_tolerance` at the other end of the range,
 * and the group that closes the gap the 2026-08-09 captain decision named.
 * Frost kills a plant and the gardener can see why. Heat does something worse:
 * a bolted crop is still standing, still green and completely inedible, and a
 * beginner has no idea what happened or that anything could have been done.
 *
 * Three fields carry the whole rule.
 *
 * `response` decides which sentence the product says, because the failures are
 * genuinely different and flattening them would produce copy that is wrong for
 * most of the set. A radish runs to seed, a tomato drops the flowers it has
 * open, and a cucurbit opens flowers that were never going to fruit.
 *
 * The two temperature bands are ranges rather than points for the reason
 * `rangeSchema` gives: the consulted sources put the onset in different places
 * and no record may state a midpoint nobody published. The engine reads the
 * bottom of the band, which is the same safety asymmetry the frost anchor
 * applies, because the cost of warning early is a shade cloth and the cost of
 * warning late is the crop.
 *
 * `stages_at_risk` is what stops the product warning about something that
 * cannot happen. A tomato at the seedling stage has no flowers to drop, and
 * telling it that it will lose them is the kind of noise that gets an interrupt
 * channel muted.
 *
 * The group is absent, rather than carrying a `none` response, for a crop whose
 * sources publish no threshold. Silence is safe and a synthesised temperature
 * is not, which is the same rule the greenhouse targets follow.
 */
export const heatSchema = withProvenance({
  response: heatStressResponseSchema,
  /**
   * The daily maximum air temperature at or above which the response begins.
   *
   * A band because the sources disagree, and read at its bottom by the engine.
   */
  day_max_temp_c: rangeSchema,
  /**
   * The overnight minimum that must be reached as well, where the sources make
   * the response depend on the night too.
   *
   * Absent where they do not. A tomato drops its flowers because the night
   * never let it recover, and a cool night after a hot day is a different event
   * from two hot nights in a row.
   */
  night_min_temp_c: rangeSchema.optional(),
  /** The stages during which the response can actually happen. */
  stages_at_risk: z.array(stageKeySchema).min(1),
  /** What this crop's sources say to do about it. Never empty. */
  relief: z.array(heatReliefSchema).min(1),
});

/** What causes a planting to move into a stage. */
export const stageEntryConditionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('task_completed'), family: taskFamilySchema }),
  z.strictObject({
    kind: z.literal('user_observation'),
    /**
     * Written for someone who has never gardened, because it is what they answer.
     *
     * This is gardener-facing prose, so design system amendment A5 applies to
     * it: no folk measures, and every dimension it states is a number with a
     * unit. The gate is here rather than in ESLint because the prose lives in
     * YAML, which ESLint never reads.
     */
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

/**
 * One stage on the spine the task engine walks.
 *
 * `recurring` and `year_index` are the whole of what makes a perennial work.
 * An annual sets `recurring: false` and `year_index: 1` on every stage and
 * behaves exactly as it does today, so the two columns cost nothing now and
 * save a migration later.
 */
export const stageSchema = z.strictObject({
  stage_key: stageKeySchema,
  entry_condition: stageEntryConditionSchema,
  /**
   * What enters this stage instead for a plant sown where it will grow.
   *
   * A spine describes one route and most crops only have one, so this is absent
   * on 31 of the 35 records and reads exactly as it did before it existed. The
   * four it is for are basil, broccoli, cabbage and cauliflower, which publish
   * `direct_sow` beside `sow_indoor_transplant` and gate `vegetative` on a
   * completed `transplant`. A gardener who sows one of those where it will grow
   * has a plant that will never be transplanted, so that gate can never be met
   * and the plant stood at `seedling` from spring to autumn: no watering at the
   * stage's own rate, no protection, and never a word about picking it.
   *
   * **It is a second condition rather than a second spine because one stage of
   * five differs.** Duplicating the other four would be four chances for the two
   * copies to drift, and the durations, the water, the frost tolerance and the
   * actions are facts about the plant rather than about how it was started.
   *
   * **It is read off the planting and never off the crop**, because the route is
   * the gardener's own: `wasRaisedUnderCover` in the task engine is the one
   * reader, and `plantings.raised_under_cover` is what it asks. A record that
   * publishes no `direct_sow` must not carry this, and this must never name a
   * `transplant`, both of which the linter refuses.
   */
  entry_condition_direct_sown: stageEntryConditionSchema.optional(),
  typical_duration_days: rangeSchema.optional(),
  water_mm_per_week: z.number().positive().optional(),
  frost_tolerance_at_stage: frostToleranceSchema,
  /** How often this stage wants attention. Task volume as a property of data. */
  task_cadence_days: z.number().positive().optional(),
  actions: z.array(stageActionSchema).default([]),
  recurring: z.boolean().default(false),
  year_index: z.number().int().positive().nullable().default(1),
});

/**
 * What this crop needs at this stage inside a greenhouse.
 *
 * Every number here is curated and cited. Nothing in this group is ever derived
 * from the outdoor forecast, and nothing in it is ever written by a model: no
 * provider's structured-output schema layer supports numeric constraints, so a
 * model-emitted temperature could not be constrained even in principle. That
 * settles it permanently rather than as a preference.
 *
 * Empty is legal and means no greenhouse condition tasks for this crop. Silence
 * is safe; invention is not.
 */
export const greenhouseTargetSchema = z
  .strictObject({
    stage_key: stageKeySchema,
    air_temp_day_c: rangeSchema,
    air_temp_night_c: rangeSchema,
    /** Below this, this crop at this stage suffers. Stated in a task, never inferred. */
    damage_temp_min_c: z.number(),
    humidity_band: humidityBandSchema,
    light_requirement: sunRequirementSchema,
    daily_light_hours_min: z.number().min(0).max(24),
    /**
     * Above this outdoor-driven interior temperature, open up. Set to the top
     * of the stage's own optimum day band, because that is the one thing the
     * sources state and the one thing the rule needs.
     */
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

/**
 * The perennial group, defined now and null for every annual.
 *
 * Nothing in v1 grows a perennial. The group exists so that adding one is a
 * data change rather than a migration, and the four fields that make a
 * perennial a different product rather than a longer annual are named here:
 * hardiness is not frost tolerance, chill hours decide geography rather than
 * calendar, the annual cycle anchors on bud break rather than on last frost,
 * and a productive life gives the engine an end.
 */
export const perennialSchema = z.strictObject({
  years_to_first_harvest: rangeSchema,
  productive_life_years: rangeSchema.optional(),
  /** Winter survival, which is a completely different question from frost tolerance. */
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
  /** Plain language, because this is what a first-time gardener matches against. */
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

/** One curated crop record, as it exists at `data/crops/<slug>.yaml`. */
export const cropRecordSchema = z.strictObject({
  slug: z.string().regex(/^[a-z][a-z0-9-]*$/),
  version: z.number().int().positive(),
  common_name: z.string().min(1),
  scientific_name: z.string().min(1),
  /** Validated against GBIF, which owns that vocabulary, rather than against a local list. */
  gbif_usage_key: z.number().int().positive().optional(),
  crop_family: cropFamilySchema,
  crop_category: cropCategorySchema,
  lifecycle: lifecycleSchema,
  difficulty: difficultySchema,
  /**
   * Every kind of flower this crop opens, in the order a gardener first sees them.
   *
   * A botanical fact about the plant, so it sits beside `crop_family` and
   * `lifecycle` rather than inside a cited field group: it is what the species
   * is, not a figure a source measured, and the three ungated fields above it
   * are the same kind of fact.
   *
   * One value is the ordinary case. `[perfect]` says every flower carries both
   * halves, which is a tomato, a radish and a basil, and it means every flower
   * the gardener sees can become fruit. Two values say the plant carries the
   * sexes in separate flowers, and the order is the order they open: a cucurbit
   * is `[male, female]` because its opening flush is male and drops.
   *
   * That second case is the reason the field exists. A beginner watching the
   * first flowers fall reads it as failure, and until this field existed nothing
   * in the record could say otherwise. The linter makes the field do work rather
   * than sit there: a crop that carries both sexes must also carry a curated
   * problem covering the flowering stage, so the reassurance cannot be forgotten.
   *
   * A crop whose sexes sit on separate plants, which is a dioecious crop such as
   * asparagus, is deliberately not expressible yet. Nothing in the set is one,
   * and the field it would need is a second field about how the sexes are spread
   * across plants rather than another value here. It is added when the first such
   * crop is curated, with sources, rather than guessed at now.
   */
  flower_sexes: z.array(flowerSexSchema).min(1),
  appearance: appearanceSchema,
  suitability: suitabilitySchema,
  medium: mediumSchema,
  sowing: sowingSchema,
  water: waterSchema,
  harvest: harvestSchema,
  /** Null on every crop that is never staked or pinched, which is most of them. */
  training: trainingSchema.nullable().default(null),
  /**
   * Null where no consulted source publishes a temperature for this crop.
   *
   * The same shape as `perennial`: an explicit null is a statement rather than
   * an omission, and it is what makes the heat interrupt silent for a crop
   * nobody has curated a threshold for yet.
   */
  heat: heatSchema.nullable().default(null),
  stages: z.array(stageSchema).min(1),
  greenhouse: greenhouseSchema.default({ targets: [], sources: [], conflicts: [] }),
  perennial: perennialSchema.nullable().default(null),
  problems: z.array(problemSchema).default([]),
  /** Empty at launch. The shape exists because adding it later means touching every record. */
  regional_overrides: z.array(regionalOverrideSchema).default([]),
  last_reviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type CropRecord = z.infer<typeof cropRecordSchema>;
export type CropAppearance = z.infer<typeof appearanceSchema>;
export type CropStage = z.infer<typeof stageSchema>;
export type StageEntryCondition = z.infer<typeof stageEntryConditionSchema>;
export type CropTraining = z.infer<typeof trainingSchema>;
export type CropHeat = z.infer<typeof heatSchema>;
export type GreenhouseTarget = z.infer<typeof greenhouseTargetSchema>;
export type CropProblem = z.infer<typeof problemSchema>;
