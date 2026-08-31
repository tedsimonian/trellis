import {
  ENUM_DEFINITIONS,
  FROST_TOLERANCE_VALUES,
  assertNever,
  mediaForContainer,
  type ContainerKind,
  type CropCategory,
  type CropFamily,
  type DaysToMaturityBasis,
  type PlantArchetype,
  type StageKey,
  type TaskFamily,
} from '@trellis/domain';

import {
  CONTAINER_DEPTH_CM_BOUND,
  CONTAINER_VOLUME_L_BOUND,
  DAILY_LIGHT_HOURS_BOUND,
  DAYS_TO_MATURITY_BOUND,
  FROST_RELATIVE_WEEKS_BOUND,
  GERMINATION_DAYS_BOUND,
  HARDENING_OFF_DAYS_BOUND,
  HARVEST_WINDOW_DAYS_BOUND,
  HEAT_ONSET_C_BOUND,
  MEDIUM_PH_BOUND,
  SOW_DEPTH_MM_BOUND,
  SPACING_CM_BOUND,
  STAGE_DURATION_DAYS_BOUND,
  STAGE_ORDER,
  SUCCESSION_INTERVAL_DAYS_BOUND,
  SUN_HOURS_BY_REQUIREMENT,
  TASK_CADENCE_DAYS_BOUND,
  TEMPERATURE_C_BOUND,
  WATER_L_PER_PLANT_BOUND,
  WATER_MM_PER_WEEK_BOUND,
  type Bound,
} from './bounds.js';
import { fieldConfidence, type CropRecord, type CropStage, type CuratedRange } from './schema.js';

/**
 * Any field group that carries its own three references and its own confidence.
 *
 * Structural rather than a union of the six, because every reader below wants
 * the provenance and none of them wants the fields the groups differ in.
 */
type CitedGroup = Pick<
  CropRecord['suitability'],
  'confidence' | 'field_confidence' | 'sources' | 'conflicts'
>;

/**
 * Every field group on a record that carries the full provenance shape, in reading order.
 *
 * One list, so a new group is added in one place and every check that walks the
 * groups picks it up. `training` and `heat` are absent from most records, which
 * is what a null group means, and they drop out here rather than at each caller.
 * The greenhouse and perennial groups are not here because they carry a subset
 * of the shape; `collectPartialProvenanceEnums` reads those.
 *
 * @param record - The curated record.
 * @returns The groups the citation gate applies to.
 */
function citedGroups(record: CropRecord): readonly CitedGroup[] {
  return [
    record.suitability,
    record.medium,
    record.sowing,
    record.water,
    record.harvest,
    ...(record.training === null ? [] : [record.training]),
    ...(record.heat === null ? [] : [record.heat]),
  ];
}

/** One thing wrong with a record, or with the set of records taken together. */
export interface LintIssue {
  readonly rule: string;
  readonly crop: string;
  readonly path: string;
  readonly message: string;
}

/**
 * How far apart two crops in the same botanical family may sit on the frost
 * tolerance scale before the linter calls it a curation error.
 *
 * Plan section 7.7 point 3: "a brassica marked `tender` is almost certainly
 * wrong". Two bands is the widest genuine spread in the v1 set, because a
 * family really can hold both a hardy and a half-hardy member, but a family
 * holding both `very_hardy` and `very_tender` is a transcription error.
 */
const MAX_FROST_TOLERANCE_SPREAD_WITHIN_FAMILY = 2;

/**
 * Sowing depth bounds, keyed by crop category as a proxy for seed size.
 *
 * Plan section 7.7 point 3 asks for a depth that scales with seed size, and the
 * universally published rule of thumb is two to three times the seed's own
 * diameter. The record does not carry a seed diameter, so the category stands
 * in for it: a legume seed is large and goes deep, a herb seed is dust and goes
 * on the surface. The bounds are wide enough that only a genuine unit error or
 * a misread table trips them.
 */
const SOW_DEPTH_MM_BY_CATEGORY: Readonly<Record<CropCategory, Bound>> = {
  vegetable_leaf: { min: 0, max: 20, hint: 'Leaf crop seed is small and sits near the surface.' },
  vegetable_root: {
    min: 3,
    max: 30,
    hint: 'Root crop seed goes shallow; the root does the descending.',
  },
  // The ceiling is 51 rather than 30 because Utah State plants watermelon seed
  // "1-2 inches deep", and two inches is 50.8 mm. The big cucurbit seeds are the
  // outlier in this category, and a bound that rejects a cited tier 1 figure is
  // the bound being wrong rather than the record.
  vegetable_fruit: { min: 3, max: 51, hint: 'Fruiting vegetable seed is medium sized.' },
  // The floor is 12 rather than 15 because Utah State publishes "½-1 inch deep"
  // for the garden pea, and half an inch is 12.7 mm. A bound that rejects a
  // cited tier 1 figure is the bound being wrong, not the record.
  legume: { min: 12, max: 80, hint: 'Legume seed is large and needs real depth.' },
  herb: {
    min: 0,
    max: 15,
    hint: 'Herb seed is very small and many kinds need light to germinate.',
  },
  // The ceiling is 51 rather than 20 because the sunflower is in this category
  // and Iowa State direct seeds it "1-2 inches deep", where two inches is
  // 50.8 mm. Bedding annual seed really is small, and one large-seeded annual
  // sets the ceiling for the category the way the watermelon does for the
  // fruiting vegetables. A bound that rejects a cited tier 1 figure is the
  // bound being wrong rather than the record.
  flowering_annual: {
    min: 0,
    max: 51,
    hint: 'Annual flower seed is small, apart from the sunflower.',
  },
  soft_fruit: { min: 0, max: 30, hint: 'Soft fruit is normally planted rather than sown.' },
  tree_fruit: { min: 0, max: 80, hint: 'Tree fruit is planted as a tree, not sown.' },
  ornamental: { min: 0, max: 30, hint: 'Ornamental seed varies; this is a sanity bound only.' },
};

/**
 * The shallowest usable rooting depth any member of a family tolerates, in centimetres.
 *
 * Plan section 7.7 point 3 asks that `container_depth_min_cm` exceed root depth
 * expectations for the family, so this is a floor and not a target: a record
 * below its family's floor is wrong, and a record well above it is simply a
 * deep-rooted member of that family.
 *
 * Every floor is the shallowest depth a consulted tier 1 source publishes for any
 * member of that family, and each one names its source below. Most come from NC
 * State Extension Gardener Handbook chapter 18, Table 18-1, "Minimum container
 * size needed for vegetables". Where that table lists no member of a family, the
 * floor comes from the same source the records of that family read their own
 * depth from, which is the UC Master Gardener root-depth passage or Texas A&M
 * E-545. A family gets a floor when its first crop is curated. Inventing more
 * numbers now, for families with no record to check, would be synthesising values
 * no source states.
 *
 * Family is a weaker predictor than category here, because one family holds both
 * a radish and a broccoli. The plan names family, so family is what this uses.
 */
const FAMILY_MIN_ROOTING_DEPTH_CM: Partial<Readonly<Record<CropFamily, number>>> = {
  // Radish and mustard greens, 4 to 6 inches. 4 inches is 10.2 cm.
  brassica: 10.2,
  // Tomato, 12 to 24 inches. 12 inches is 30.5 cm.
  solanaceae: 30.5,
  // Herbs generally, a 4 inch to 6 inch pot. 4 inches is 10.2 cm.
  lamiaceae: 10.2,
  // Cucumber, 8 inches, which is the shallowest cucurbit the table lists. Both
  // squash rows are 12 to 24 inches. 8 inches is 20.3 cm.
  cucurbit: 20.3,
  // Spinach, 4 to 6 inches. 4 inches is 10.2 cm.
  amaranthaceae: 10.2,
  // Celery, which the UC Master Gardener root-depth passage calls shallow rooted
  // at the top 6 to 12 inches. 6 inches is 15.2 cm, and it is shallower than the
  // 10 inches Table 18-1 gives for carrot.
  apiaceae: 15.2,
  // Lettuce, 6 to 8 inches. 6 inches is 15.2 cm.
  asteraceae: 15.2,
  // Beans, 8 to 10 inches, which is shallower than the 12 inches the table gives
  // for peas. 8 inches is 20.3 cm.
  fabaceae: 20.3,
  // Scallions, 6 inches, which is deeper than the 4 inches the green garlic row
  // gives; no record in this set is a garlic. 6 inches is 15.2 cm.
  allium: 15.2,
  // Sweet corn, which the UC Master Gardener root-depth passage calls shallow
  // rooted at the top 6 to 12 inches. 6 inches is 15.2 cm.
  poaceae: 15.2,
};

/**
 * The stage a crop carrying separate male and female flowers must answer for.
 *
 * The opening flush is male on every cucurbit, and it opens and drops. A
 * beginner reads that as the plant failing. See `checkFlowerSexPath`.
 */
const FLOWER_SEX_WORRY_STAGE: StageKey = 'flowering';

/**
 * Stages that never carry a greenhouse target.
 *
 * Plan section 7.7 point 3 requires a target row for every stage reachable
 * under cover. These two are not: a plant in `senescence` is finishing and a
 * plant in `dormant` is deliberately held cold, so holding a growing
 * temperature at either would be the wrong instruction rather than a missing one.
 */
const STAGES_WITHOUT_GREENHOUSE_TARGETS: readonly StageKey[] = ['senescence', 'dormant'];

/**
 * The stage each `days_to_maturity_basis` counts from.
 *
 * `null` means the basis is not anchored to a stage, so the sum check does not
 * apply. `last_frost` is a calendar anchor rather than a plant one, and
 * `planting_year` counts whole years.
 */
const DAYS_TO_MATURITY_ANCHOR: Readonly<Record<DaysToMaturityBasis, StageKey | null>> = {
  sowing: 'sown',
  transplant: 'vegetative',
  last_frost: null,
  bud_break: 'bud_break',
  planting_year: null,
};

/** The stage `days_to_maturity` counts up to. Durations at and past it are not part of the sum. */
const DAYS_TO_MATURITY_TERMINAL_STAGE: StageKey = 'harvest';

/**
 * The bases from which a span from sowing to harvest can be worked out.
 *
 * The succession scheduler counts that span back from the first autumn frost to
 * find the last sowing that can still mature. `sowing` states it directly and
 * `transplant` states it once the indoor lead is added. The other three are
 * anchored to a calendar date or to a whole year, so no arithmetic over them
 * produces a span, and a succession crop may not use one.
 */
const SUCCESSION_MATURITY_BASES: readonly DaysToMaturityBasis[] = ['sowing', 'transplant'];

/** Days in a week, for reading a frost-relative window stated in weeks as a length in days. */
const DAYS_PER_WEEK = 7;

/** Lifecycles that must not carry a `perennial` group, and by exclusion those that must. */
const ANNUAL_LIFECYCLES: readonly string[] = ['annual', 'biennial'];

function stageIndex(stage: StageKey): number {
  return STAGE_ORDER.indexOf(stage);
}

function frostToleranceIndex(value: string): number {
  return FROST_TOLERANCE_VALUES.indexOf(value as (typeof FROST_TOLERANCE_VALUES)[number]);
}

function checkBound(
  issues: LintIssue[],
  crop: string,
  path: string,
  value: number | undefined,
  bound: Bound,
): void {
  if (value === undefined) return;
  if (value < bound.min || value > bound.max) {
    issues.push({
      rule: 'bounds',
      crop,
      path,
      message: `${String(value)} is outside the plausible range ${String(bound.min)} to ${String(bound.max)}. ${bound.hint}`,
    });
  }
}

function checkRangeBound(
  issues: LintIssue[],
  crop: string,
  path: string,
  range: CuratedRange | undefined,
  bound: Bound,
): void {
  if (range === undefined) return;
  checkBound(issues, crop, `${path}.min`, range.min, bound);
  checkBound(issues, crop, `${path}.max`, range.max, bound);
}

/**
 * Bounds checking at write time, per plan section 7.7 point 2.
 *
 * Every curated number in the record, against the plausibility table. This is
 * the check that would have caught the "basil is not edible" class of defect
 * that [data section 2.2] found shipping in a public plant API.
 */
function lintBounds(record: CropRecord): LintIssue[] {
  const issues: LintIssue[] = [];
  const crop = record.slug;

  checkBound(
    issues,
    crop,
    'suitability.sun_hours_min',
    record.suitability.sun_hours_min,
    DAILY_LIGHT_HOURS_BOUND,
  );
  checkBound(
    issues,
    crop,
    'suitability.container_depth_min_cm',
    record.suitability.container_depth_min_cm,
    CONTAINER_DEPTH_CM_BOUND,
  );
  checkBound(
    issues,
    crop,
    'suitability.container_volume_min_l',
    record.suitability.container_volume_min_l,
    CONTAINER_VOLUME_L_BOUND,
  );

  checkRangeBound(issues, crop, 'medium.ph', record.medium.ph, MEDIUM_PH_BOUND);

  const { sowing } = record;
  checkRangeBound(
    issues,
    crop,
    'sowing.sow_outdoor_weeks_relative_to_last_frost',
    sowing.sow_outdoor_weeks_relative_to_last_frost,
    FROST_RELATIVE_WEEKS_BOUND,
  );
  checkRangeBound(
    issues,
    crop,
    'sowing.sow_indoor_weeks_before_transplant',
    sowing.sow_indoor_weeks_before_transplant,
    FROST_RELATIVE_WEEKS_BOUND,
  );
  checkRangeBound(
    issues,
    crop,
    'sowing.transplant_weeks_relative_to_last_frost',
    sowing.transplant_weeks_relative_to_last_frost,
    FROST_RELATIVE_WEEKS_BOUND,
  );
  checkBound(
    issues,
    crop,
    'sowing.soil_temp_germination_min_c',
    sowing.soil_temp_germination_min_c,
    TEMPERATURE_C_BOUND,
  );
  checkRangeBound(
    issues,
    crop,
    'sowing.soil_temp_germination_optimal_c',
    sowing.soil_temp_germination_optimal_c,
    TEMPERATURE_C_BOUND,
  );
  checkRangeBound(
    issues,
    crop,
    'sowing.succession_interval_days',
    sowing.succession_interval_days,
    SUCCESSION_INTERVAL_DAYS_BOUND,
  );
  checkRangeBound(issues, crop, 'sowing.sow_depth_mm', sowing.sow_depth_mm, SOW_DEPTH_MM_BOUND);
  checkRangeBound(
    issues,
    crop,
    'sowing.germination_days',
    sowing.germination_days,
    GERMINATION_DAYS_BOUND,
  );
  checkRangeBound(
    issues,
    crop,
    'sowing.hardening_off_days',
    sowing.hardening_off_days,
    HARDENING_OFF_DAYS_BOUND,
  );
  checkRangeBound(
    issues,
    crop,
    'sowing.days_to_maturity',
    sowing.days_to_maturity,
    DAYS_TO_MATURITY_BOUND,
  );
  checkRangeBound(issues, crop, 'sowing.sow_spacing_cm', sowing.sow_spacing_cm, SPACING_CM_BOUND);
  checkRangeBound(
    issues,
    crop,
    'sowing.spacing_in_row_cm',
    sowing.spacing_in_row_cm,
    SPACING_CM_BOUND,
  );

  checkRangeBound(
    issues,
    crop,
    'water.water_mm_per_week',
    record.water.water_mm_per_week,
    WATER_MM_PER_WEEK_BOUND,
  );
  checkBound(
    issues,
    crop,
    'water.water_l_per_plant_per_watering',
    record.water.water_l_per_plant_per_watering,
    WATER_L_PER_PLANT_BOUND,
  );

  checkRangeBound(
    issues,
    crop,
    'harvest.harvest_window_days',
    record.harvest.harvest_window_days,
    HARVEST_WINDOW_DAYS_BOUND,
  );

  if (record.heat !== null) {
    checkRangeBound(
      issues,
      crop,
      'heat.day_max_temp_c',
      record.heat.day_max_temp_c,
      HEAT_ONSET_C_BOUND,
    );
    checkRangeBound(
      issues,
      crop,
      'heat.night_min_temp_c',
      record.heat.night_min_temp_c,
      HEAT_ONSET_C_BOUND,
    );
  }

  record.stages.forEach((stage, index) => {
    const path = `stages[${String(index)}]`;
    checkRangeBound(
      issues,
      crop,
      `${path}.typical_duration_days`,
      stage.typical_duration_days,
      STAGE_DURATION_DAYS_BOUND,
    );
    checkBound(
      issues,
      crop,
      `${path}.water_mm_per_week`,
      stage.water_mm_per_week,
      WATER_MM_PER_WEEK_BOUND,
    );
    checkBound(
      issues,
      crop,
      `${path}.task_cadence_days`,
      stage.task_cadence_days,
      TASK_CADENCE_DAYS_BOUND,
    );
  });

  record.greenhouse.targets.forEach((target, index) => {
    const path = `greenhouse.targets[${String(index)}]`;
    checkRangeBound(
      issues,
      crop,
      `${path}.air_temp_day_c`,
      target.air_temp_day_c,
      TEMPERATURE_C_BOUND,
    );
    checkRangeBound(
      issues,
      crop,
      `${path}.air_temp_night_c`,
      target.air_temp_night_c,
      TEMPERATURE_C_BOUND,
    );
    checkBound(
      issues,
      crop,
      `${path}.damage_temp_min_c`,
      target.damage_temp_min_c,
      TEMPERATURE_C_BOUND,
    );
    checkBound(
      issues,
      crop,
      `${path}.ventilation_trigger_temp_c`,
      target.ventilation_trigger_temp_c,
      TEMPERATURE_C_BOUND,
    );
    checkBound(
      issues,
      crop,
      `${path}.daily_light_hours_min`,
      target.daily_light_hours_min,
      DAILY_LIGHT_HOURS_BOUND,
    );
  });

  // Seed size, by category proxy. Plan section 7.7 point 3.
  const depthBound = SOW_DEPTH_MM_BY_CATEGORY[record.crop_category];
  checkRangeBound(issues, crop, 'sowing.sow_depth_mm', sowing.sow_depth_mm, depthBound);

  return issues;
}

/** Records one finding. Every rule below takes one rather than building a list. */
type Push = (rule: string, path: string, message: string) => void;

/**
 * A crop's own name is stored as it is written at the head of a line.
 *
 * Every generator that puts the name inside a sentence lowers it first, and
 * `plant_name` in `packages/task-engine/src/generate.ts` does exactly that at
 * every one of its call sites. So a record stores the capitalised form and the
 * engine borrows the lower-case one, which means the two cases are not
 * interchangeable and a record cannot choose either.
 *
 * Nine records stored a lower-case name on 2026-08-12, and every surface
 * that heads a line with it read "bush bean" and "spring onion": the shortlist
 * row, the Garden tab's container card, and the diary. Lowering a name that is
 * already lower changes nothing, so nothing failed and nothing looked wrong to
 * the engine's own tests.
 */
function checkCommonNameCase(record: CropRecord, push: Push): void {
  const [first] = record.common_name;
  if (first === undefined || first === first.toUpperCase()) return;
  push(
    'common-name-case',
    'common_name',
    `"${record.common_name}" starts lower case. A name is stored as it is written at the head of a line, and every generator lowers it for use inside a sentence.`,
  );
}

/** The sun band and the hours must say the same thing. */
function checkSunBandAgreement(record: CropRecord, push: Push): void {
  const bound = SUN_HOURS_BY_REQUIREMENT[record.suitability.sun_requirement];
  const hours = record.suitability.sun_hours_min;
  if (hours < bound.min || hours > bound.max) {
    push(
      'sun-band-agreement',
      'suitability.sun_hours_min',
      `${String(hours)} hours does not sit in the ${record.suitability.sun_requirement} band. ${bound.hint}`,
    );
  }
}

/**
 * The list of flower sexes has to describe one plant coherently.
 *
 * `perfect` says one flower carries both halves, so it cannot sit beside a
 * single-sexed flower on the same record: a crop is one or the other, and a
 * record claiming both is a curator having written down the botany and the
 * gardener's view of it at once.
 */
function checkFlowerSexes(record: CropRecord, push: Push): void {
  const sexes = record.flower_sexes;
  if (new Set(sexes).size !== sexes.length) {
    push('flower-sexes', 'flower_sexes', 'The same flower sex is listed twice.');
  }
  if (sexes.includes('perfect') && sexes.length > 1) {
    push(
      'flower-sexes',
      'flower_sexes',
      'A perfect flower carries both halves already, so it cannot be listed beside a male or a female flower.',
    );
  }
}

/**
 * The archetypes that can honestly draw a crop of a given category.
 *
 * Only the categories where the shape follows from what is harvested are listed,
 * and a category absent here constrains nothing. `vegetable_fruit` is the reason
 * for that split: a tomato and a courgette are both grown for their fruit and
 * are drawn as an upright stem and a sprawling runner, so the category cannot
 * decide between them. The ones below can, and without this rule the archetype
 * would be a field nobody could get wrong loudly: a root crop drawn as a bush
 * still renders, it just draws the wrong plant.
 *
 * A crop harvested below ground is drawn as a root, as a tuber or as an allium,
 * because a radish is one swelling on a taproot, a potato is a handful on a
 * stolon and an onion is a bulb under strap leaves, and the category cannot tell
 * which. `tree_fruit` can be told, and is: perennial fruit on a woody framework
 * is the one thing the tree silhouette draws.
 *
 * A leaf crop takes two more shapes than the rosette for the same reason, and
 * the enumeration says which crops they are for rather than this file deciding:
 * `brassica` is declared for kale, broccoli and cabbage, and `allium` for spring
 * onion, chive and garlic. All three are grown for foliage and none of them opens
 * from a central whorl the way a lettuce does, so refusing them here would have
 * forced every cole crop and every allium onto a silhouette that draws the wrong
 * plant.
 */
const ARCHETYPES_BY_CATEGORY: Partial<Record<CropCategory, readonly PlantArchetype[]>> = {
  vegetable_root: ['root', 'tuber', 'allium'],
  vegetable_leaf: ['rosette', 'micro', 'brassica', 'allium'],
  herb: ['herb'],
  flowering_annual: ['flower'],
  tree_fruit: ['tree'],
};

/** The drawn shape has to be one the crop's own category could produce. */
function checkAppearance(record: CropRecord, push: Push): void {
  const allowed = ARCHETYPES_BY_CATEGORY[record.crop_category];
  if (allowed === undefined || allowed.includes(record.appearance.archetype)) return;
  push(
    'appearance-category',
    'appearance.archetype',
    `A ${record.crop_category} crop is drawn as ${allowed.join(' or ')}, not as ${record.appearance.archetype}.`,
  );
}

/**
 * A crop whose sexes sit in separate flowers must answer the worry that causes.
 *
 * The opening flush is male and it drops without setting anything, which reads
 * as failure to someone who has never grown one. The record is where that gets
 * answered, in the same place and the same shape as every other predictable
 * worry the set carries: a curated problem on the flowering stage. Without this
 * rule the field would be a fact nothing acts on.
 */
function checkFlowerSexPath(record: CropRecord, push: Push): void {
  const sexes = new Set(record.flower_sexes);
  if (!sexes.has('male') || !sexes.has('female')) return;

  const answered = record.problems.some((problem) =>
    problem.stages_affected.includes(FLOWER_SEX_WORRY_STAGE),
  );
  if (answered) return;

  push(
    'flower-sex-path',
    'problems',
    `The crop carries male and female flowers, so its first flowers open and drop, and no problem covers the ${FLOWER_SEX_WORRY_STAGE} stage to say that is normal.`,
  );
}

/**
 * A heat response has to point at stages this record actually has.
 *
 * The field only earns its place by silencing the interrupt where the response
 * cannot happen, and a stage key that is not on the spine silences it
 * everywhere without saying so. A tomato whose group named `senescence` would
 * simply never warn, and nothing would report that.
 */
function checkHeatStages(record: CropRecord, push: Push): void {
  const { heat } = record;
  if (heat === null) return;

  const spine = new Set(record.stages.map((stage) => stage.stage_key));
  for (const stage of heat.stages_at_risk) {
    if (spine.has(stage)) continue;
    push(
      'heat-stages',
      `heat.stages_at_risk.${stage}`,
      'The stage is not on this record’s stage spine, so the heat interrupt could never fire.',
    );
  }
}

/**
 * A hot night is not hotter than a hot day.
 *
 * The two bands come from the same sentence in the same source and a
 * transposition between them is the mistake a curator makes at speed. It would
 * produce a rule that never fires, which is the silent kind of wrong.
 */
function checkHeatNightBand(record: CropRecord, push: Push): void {
  const { heat } = record;
  if (heat?.night_min_temp_c === undefined) return;

  if (heat.night_min_temp_c.min > heat.day_max_temp_c.min) {
    push(
      'heat-night-band',
      'heat.night_min_temp_c',
      'The overnight band starts above the daytime band, which means the two are the wrong way round.',
    );
  }
}

/**
 * A bolting crop is a cool-season crop, and the heat onset has to sit above the
 * ground temperature it germinates at.
 *
 * The one cross-field check the group affords. A record whose heat onset fell
 * below its own germination minimum would be claiming the crop is in trouble
 * from the day it is sown, and that is a decimal point or a unit rather than a
 * fact about the plant.
 */
function checkHeatAboveGermination(record: CropRecord, push: Push): void {
  const { heat } = record;
  const minimum = record.sowing.soil_temp_germination_min_c;
  if (heat === null || minimum === undefined) return;

  if (heat.day_max_temp_c.min <= minimum) {
    push(
      'heat-above-germination',
      'heat.day_max_temp_c',
      `The heat onset is at or below the ${String(minimum)} degree germination minimum, so the crop would be in trouble from the day it is sown.`,
    );
  }
}

/** The stage spine must be ordered and must not repeat a stage. */
function checkStageSpine(record: CropRecord, push: Push): void {
  const seen = new Set<StageKey>();
  let previousIndex = -1;
  for (const stage of record.stages) {
    if (seen.has(stage.stage_key)) {
      push('stage-spine', `stages.${stage.stage_key}`, 'The stage appears twice.');
    }
    seen.add(stage.stage_key);
    const index = stageIndex(stage.stage_key);
    if (index <= previousIndex) {
      push(
        'stage-spine',
        `stages.${stage.stage_key}`,
        'The stages are out of order. They must follow the order declared in data/enums/stage_key.yaml.',
      );
    }
    previousIndex = index;
  }
}

/**
 * No stage may claim to be hardier than the crop, because the crop-level value
 * is the best case across the whole life of the plant.
 */
function checkStageFrostTolerance(record: CropRecord, push: Push): void {
  const cropTolerance = frostToleranceIndex(record.suitability.frost_tolerance);
  for (const stage of record.stages) {
    if (frostToleranceIndex(stage.frost_tolerance_at_stage) < cropTolerance) {
      push(
        'stage-frost-tolerance',
        `stages.${stage.stage_key}.frost_tolerance_at_stage`,
        `A stage cannot be hardier than the crop, which is ${record.suitability.frost_tolerance}.`,
      );
    }
  }
}

/**
 * Stage durations must sum consistently with `days_to_maturity`.
 *
 * Plan section 7.7 point 3: a 25 day radish with five 20 day stages is
 * impossible, and only the two numbers read together say so.
 */
function checkStageDurationSum(record: CropRecord, push: Push): void {
  const anchor = DAYS_TO_MATURITY_ANCHOR[record.sowing.days_to_maturity_basis];
  if (anchor === null) return;

  const from = stageIndex(anchor);
  const to = stageIndex(DAYS_TO_MATURITY_TERMINAL_STAGE);
  const counted = record.stages.filter((stage) => {
    const index = stageIndex(stage.stage_key);
    return index >= from && index < to && stage.typical_duration_days !== undefined;
  });
  if (counted.length === 0) return;

  const sumMin = counted.reduce(
    (total, stage) => total + (stage.typical_duration_days?.min ?? 0),
    0,
  );
  const sumMax = counted.reduce(
    (total, stage) => total + (stage.typical_duration_days?.max ?? 0),
    0,
  );
  const { days_to_maturity: maturity } = record.sowing;
  if (sumMin > maturity.max || sumMax < maturity.min) {
    push(
      'stage-duration-sum',
      'stages',
      `Stage durations from ${anchor} to ${DAYS_TO_MATURITY_TERMINAL_STAGE} sum to ${String(sumMin)} to ${String(sumMax)} days, which cannot produce a days_to_maturity of ${String(maturity.min)} to ${String(maturity.max)}.`,
    );
  }
}

/** The three container fields must tell one story, and the depth must clear the family's floor. */
function checkContainers(record: CropRecord, push: Push): void {
  const { suitability } = record;

  if (!suitability.container_suitable) {
    if (
      suitability.container_kinds.length > 0 ||
      suitability.container_depth_min_cm !== undefined
    ) {
      push(
        'container-coherence',
        'suitability.container_suitable',
        'The crop is marked unsuitable for containers but still carries container fields.',
      );
    }
    return;
  }

  if (suitability.container_kinds.length === 0) {
    push(
      'container-coherence',
      'suitability.container_kinds',
      'A container-suitable crop must name the kinds that work.',
    );
  }
  if (suitability.container_depth_min_cm === undefined) {
    push(
      'container-coherence',
      'suitability.container_depth_min_cm',
      'A container-suitable crop must state the rooting depth it needs, because that is the gate at recommendation time.',
    );
    return;
  }
  const floor = FAMILY_MIN_ROOTING_DEPTH_CM[record.crop_family];
  if (floor !== undefined && suitability.container_depth_min_cm < floor) {
    push(
      'container-depth',
      'suitability.container_depth_min_cm',
      `${String(suitability.container_depth_min_cm)} cm is below the ${String(floor)} cm floor for ${record.crop_family}.`,
    );
  }
}

/**
 * Where a crop that is unsuitable for containers grows.
 *
 * `container_kinds` is empty for such a crop, by the rule above, so there is
 * nothing left to check the fill against. It still grows somewhere, and the
 * only somewhere left is the ground.
 */
const GROUND_ONLY: readonly ContainerKind[] = ['ground'];

/**
 * Every place the crop may grow has a fill, and every fill has a place.
 *
 * The first half is the one that matters: a container spec card drawn for a pot
 * whose crop names no potting medium would show a Fill row with nothing in it,
 * and the audit rates that failure crop-dies-if-unmet, because the gardener
 * then reaches for garden soil. The second half catches the mirror mistake, a
 * record naming a medium no container it allows can hold.
 */
function checkMediumCoherence(record: CropRecord, push: Push): void {
  const { media } = record.medium;
  const kinds = record.suitability.container_suitable
    ? record.suitability.container_kinds
    : GROUND_ONLY;

  for (const kind of kinds) {
    if (mediaForContainer(kind, media).length > 0) continue;
    push(
      'medium-coherence',
      'medium.media',
      `The crop allows a ${kind} and names no medium that may fill one, so the container spec card would draw a Fill row with nothing in it.`,
    );
  }

  const reachable = new Set(kinds.flatMap((kind) => mediaForContainer(kind, media)));
  for (const medium of media) {
    if (reachable.has(medium)) continue;
    push(
      'medium-coherence',
      'medium.media',
      `The crop names ${medium}, and no place it may grow can be filled with it.`,
    );
  }
}

/**
 * A crop that opens male and female flowers says so at the flowering stage, and
 * a crop whose flowers are perfect never does.
 *
 * Both halves matter and the second one is the point. A tomato flower carries
 * both halves, so every flower it opens can set fruit on its own and there is
 * nothing to tell the gardener; a task saying otherwise would invent a worry the
 * plant does not have. The two crops are genuinely different and this is what
 * stops the difference being flattened into one instruction for everything that
 * fruits.
 */
function checkPollinationPath(record: CropRecord, push: Push): void {
  const sexes = new Set(record.flower_sexes);
  const separate = sexes.has('male') && sexes.has('female');
  const stages = record.stages.filter((stage) => stage.actions.includes('pollinate'));

  if (separate && stages.length === 0) {
    push(
      'pollination-path',
      'stages',
      'The crop carries male and female flowers, so a flower only sets fruit once pollen reaches it from another one, and no stage carries a pollinate action to say so.',
    );
  }
  if (!separate && stages.length > 0) {
    push(
      'pollination-path',
      `stages.${stages[0]?.stage_key ?? ''}.actions`,
      'Every flower this crop opens carries both halves, so there is nothing about pollination to tell the gardener and a pollinate action would invent a worry.',
    );
  }
}

/**
 * A crop that is pinched says which pinch, and a crop that says so is pinched.
 *
 * The two kinds are opposite instructions, so an action with no
 * `training.pinch_style` behind it is a job the engine cannot describe, and a
 * `training` group no stage reaches is a curated fact nothing will ever say.
 */
function checkTrainingPath(record: CropRecord, push: Push): void {
  const pinched = record.stages.some((stage) => stage.actions.includes('pinch'));
  if (pinched && record.training === null) {
    push(
      'training-path',
      'training',
      'A stage carries a pinch action and the record states no training group, so nothing says whether the job is a side shoot or the growing tip.',
    );
  }
  if (!pinched && record.training !== null) {
    push(
      'training-path',
      'stages',
      'The record states how the crop is pinched and no stage carries a pinch action, so no task would ever tell the gardener to do it.',
    );
  }
}

/**
 * Every watering fault the water group names is a problem this record carries.
 *
 * The watering task states the fault by name while the water is going on, so a
 * name with no problem behind it would be the product asserting a disorder it
 * has curated nothing about. The kind check is the honest half: blossom end rot
 * is a `disorder` because the response is to change what the gardener is doing,
 * and a pest or a disease named here would be a miscuration rather than a
 * watering fault.
 */
function checkWaterConsistencyFaults(record: CropRecord, push: Push): void {
  for (const name of record.water.consistency_faults) {
    const problem = record.problems.find((row) => row.name === name);
    if (problem === undefined) {
      push(
        'water-consistency-faults',
        'water.consistency_faults',
        `"${name}" is named as a fault uneven watering causes and the record carries no problem of that name.`,
      );
      continue;
    }
    if (problem.kind !== 'disorder') {
      push(
        'water-consistency-faults',
        'water.consistency_faults',
        `"${name}" is a ${problem.kind} on this record. A fault uneven watering causes is a disorder, because the response is to change what the gardener is doing.`,
      );
    }
  }
}

/**
 * A support kind without an action that installs it leaves the user with a
 * plant and no instruction.
 */
function checkSupportPath(record: CropRecord, push: Push): void {
  const support = record.suitability.support_required;
  if (support === 'none') return;
  if (record.stages.some((stage) => stage.actions.includes('support'))) return;
  push(
    'support-path',
    'stages',
    `The crop needs a ${support} but no stage carries a support action, so no task would ever tell the user to put one in.`,
  );
}

/**
 * The family a stage may be gated on that only one of the two routes ever
 * generates.
 *
 * `transplant` is the whole list, and it is a list rather than a constant
 * because the reason is general: a job the engine only ever offers to a plant
 * raised under cover cannot be the thing that moves a plant sown where it will
 * grow. `packages/task-engine/src/generate.ts` gates `ruleTransplant` on
 * `isUnderCover`, which is what makes that true.
 */
const UNDER_COVER_ONLY_FAMILIES: readonly TaskFamily[] = ['transplant'];

/**
 * A crop that can be sown where it will grow needs a spine a plant sown there
 * can walk to the end of.
 *
 * Named by pull request 212 and settled here. Basil, broccoli, cabbage and
 * cauliflower publish `direct_sow` beside `sow_indoor_transplant` and gate
 * `vegetative` on a completed `transplant`. A gardener who sowed one of them
 * where it would grow had a plant that could never be transplanted, so that gate
 * could never be met: the plant stood at `seedling` from spring to autumn,
 * watered at the seedling rate, never protected and never picked. The record has
 * to carry the second route or stop claiming it, and this refuses the third
 * option of claiming it and not describing it.
 *
 * Three checks, and each one refuses a different way of getting it wrong.
 *
 * A gate only a raised plant can meet, on a crop that can be sown in place, with
 * no alternative beside it, is the fault itself.
 *
 * An alternative on a crop that cannot be sown in place is data nothing will
 * ever read, because `wasRaisedUnderCover` answers true for every planting of a
 * crop with only the one route.
 *
 * An alternative that is itself a job only a raised plant can meet is the fault
 * written twice.
 */
function checkDirectSownRoute(record: CropRecord, push: Push): void {
  const directSown = record.sowing.propagation_methods.includes('direct_sow');
  for (const stage of record.stages) {
    const path = `stages.${stage.stage_key}`;
    const alternative = stage.entry_condition_direct_sown;
    if (underCoverOnlyGate(stage.entry_condition) && directSown && alternative === undefined) {
      push(
        'direct-sown-route',
        `${path}.entry_condition_direct_sown`,
        'The crop can be sown where it will grow, and this stage is entered by a job only a plant raised under cover is ever offered. A plant sown in place would stand at the stage before it for the whole season.',
      );
    }
    if (alternative === undefined) continue;
    if (!directSown) {
      push(
        'direct-sown-route',
        `${path}.entry_condition_direct_sown`,
        'The crop cannot be sown where it will grow, so nothing would ever read this condition.',
      );
    }
    if (underCoverOnlyGate(alternative)) {
      push(
        'direct-sown-route',
        `${path}.entry_condition_direct_sown`,
        'A plant sown where it will grow is never offered this job, so this condition can never be met.',
      );
    }
  }
}

/**
 * A crop raised under cover has to reach the ground.
 *
 * The mirror of the rule above, and finding 1 of MVP walkthrough 7 is what it
 * refuses. Eleven of the thirty-five records stated `sow_indoor_transplant`,
 * listed `harden_off` among a stage's actions and stated a fortnight of it, and
 * then gated every stage after `seedling` on a look or a count of days. So the
 * record asked for a fortnight of hardening off and gave the move into the
 * ground nothing to satisfy: `stageBeforePlantingOut` in the task engine finds
 * the stage entered by a completed `transplant` and finds nothing, `isUnderCover`
 * is false for every planting of that crop, and no planting-out job can be
 * offered. Courgette is on the four-crop shortlist a Minneapolis gardener is
 * offered in April, so six of its cards named the day the plant would go in the
 * ground, the run stopped at day four when the stage question carried the plant
 * off `seedling`, and the season handed over thirty pickings from a plant the
 * record still said was in a tray.
 *
 * Two checks, and the second is what makes the first reachable.
 *
 * A stage entered by a completed `transplant` is what planting out means to
 * this engine. Without one the plant never leaves the tray.
 *
 * A stage that asks for `harden_off` is what makes the run offerable, and
 * `transplantHold` will not set a soft plant out without it. `ruleHardenOff`
 * reads the stage a planting stands at, so a record stating a hardening-off
 * period that no stage asks for holds the plants on a run they can never earn a
 * day of. Mustard was that record.
 *
 * Both are asked of every record that states `sow_indoor_transplant`, because
 * that method is the tray and the move together, and
 * `checkPropagationCompleteness` already refuses one that states no
 * hardening-off period at all.
 */
function checkPlantingOutRoute(record: CropRecord, push: Push): void {
  if (!record.sowing.propagation_methods.includes('sow_indoor_transplant')) return;
  if (!record.stages.some((stage) => underCoverOnlyGate(stage.entry_condition))) {
    push(
      'planting-out-route',
      'stages',
      'The crop is raised under cover and no stage is entered by a completed transplant, so the plant can never be planted out and would be picked from while the record still says it is in a tray.',
    );
  }
  if (!record.stages.some((stage) => stage.actions.includes('harden_off'))) {
    push(
      'planting-out-route',
      'stages',
      'The crop is raised under cover and no stage asks for hardening off, so no day of the run can ever be offered and the planting out that waits on it is held for the whole season.',
    );
  }
}

/** Whether this condition is a job only a plant raised under cover is offered. */
function underCoverOnlyGate(condition: CropStage['entry_condition']): boolean {
  return (
    condition.kind === 'task_completed' && UNDER_COVER_ONLY_FAMILIES.includes(condition.family)
  );
}

/**
 * What a record has to publish before it may claim it can be sown where it will
 * grow.
 *
 * Both figures are refused here rather than allowed for downstream, and the
 * standing spacing is the one worth explaining, because the record beside it in
 * `sowDirectCopy` takes the opposite treatment and the difference is the point.
 *
 * A crop that publishes no germination minimum gets a template of its own,
 * `sow.direct.open_window_unread`, which is the same job with the figure and the
 * half-sentence stating it removed. That variant is right there because the
 * absence is real: eight of the thirty-five records publish no minimum, no
 * consulted source states one for those crops, and a sowing still stands
 * honestly on the calendar without it.
 *
 * A standing spacing is not that. All thirty-five records publish it, every
 * source that names a crop names it, and it is the one spacing figure this
 * product ever states to anybody. It is also not decoration on the direct
 * sowing card: the body is "Sow thinly ... then thin the seedlings to
 * {spacing} apart" and the instruction repeats it, so a direct sowing without
 * it is a row of seed the product cannot say what to thin to. It is load
 * bearing past the card as well, since `plantCountFor` derives how many plants
 * a container holds from it and `ruleThin` has nothing to ask for without it.
 *
 * So the two ways of getting it wrong are not equivalent. A template variant
 * would let the record exist and stay silent about the thinning; this refuses to
 * let the record exist at all, which is right where the figure is always
 * curatable and is what the rest of the product counts with. It costs no data
 * change, because every record already satisfies it.
 *
 * What it closes is the silence itself. `spacing` is a required slot on both
 * direct sowing templates, so a record omitting the figure produced a candidate
 * `rejectForMissingSlots` dropped: the crop was chosen, no sowing card was ever
 * offered, and there was no Done to press. Nothing surfaces a validator
 * rejection to a gardener, so it was silent in both directions.
 */
function checkDirectSowFields(record: CropRecord, push: Push): void {
  const { sowing } = record;
  if (!sowing.propagation_methods.includes('direct_sow')) return;

  if (sowing.sow_outdoor_weeks_relative_to_last_frost === undefined) {
    push(
      'propagation-completeness',
      'sowing.sow_outdoor_weeks_relative_to_last_frost',
      'The crop can be direct sown but states no outdoor sowing window, so no sow.direct task can be generated.',
    );
  }
  if (sowing.spacing_in_row_cm === undefined) {
    push(
      'propagation-completeness',
      'sowing.spacing_in_row_cm',
      'The crop can be direct sown but states no standing spacing, which both direct sowing templates require and both state twice, so every sow.direct candidate would be dropped by the validator and the crop would be chosen and never sown.',
    );
  }
}

/** Every propagation method the record claims needs the fields that method uses. */
function checkPropagationCompleteness(record: CropRecord, push: Push): void {
  const { sowing } = record;
  checkDirectSowFields(record, push);
  if (!sowing.propagation_methods.includes('sow_indoor_transplant')) return;

  if (sowing.sow_indoor_weeks_before_transplant === undefined) {
    push(
      'propagation-completeness',
      'sowing.sow_indoor_weeks_before_transplant',
      'The crop is started under cover but states no lead time, so no sow.indoor task can be generated.',
    );
  }
  if (sowing.transplant_weeks_relative_to_last_frost === undefined) {
    push(
      'propagation-completeness',
      'sowing.transplant_weeks_relative_to_last_frost',
      'The crop is started under cover but states no planting-out date, so no transplant task can be generated.',
    );
  }
  if (sowing.hardening_off_days === undefined) {
    push(
      'propagation-completeness',
      'sowing.hardening_off_days',
      'The crop is started under cover but states no hardening-off period, and setting a soft plant straight out is the classic first-year loss.',
    );
  }
}

/**
 * A succession crop must carry everything the scheduler counts with.
 *
 * The scheduler needs three things beyond the interval itself, and a record
 * missing any of them declares a habit that nothing will ever act on. It has to
 * be direct sown outdoors, because that is the only sowing the succession rule
 * offers. It has to state an outdoor window, because that is what bounds the
 * chain at the near end. And it has to state a span from sowing to harvest,
 * because that is what the last-sowing cutoff counts back from the first autumn
 * frost. `days_to_maturity_basis` decides whether that span is derivable at all:
 * `sowing` gives it directly, `transplant` gives it once the indoor lead is
 * added, and the rest are anchored to a calendar or to a whole year and give
 * nothing to count with.
 */
function checkSuccessionPath(record: CropRecord, push: Push): void {
  const { sowing } = record;
  if (sowing.succession_habit !== 'interval') return;

  if (!sowing.propagation_methods.includes('direct_sow')) {
    push(
      'succession-path',
      'sowing.propagation_methods',
      'The crop is sown in succession but cannot be direct sown, and a succession sowing is a direct sowing, so no sow.succession task would ever be generated.',
    );
  }
  if (sowing.sow_outdoor_weeks_relative_to_last_frost === undefined) {
    push(
      'succession-path',
      'sowing.sow_outdoor_weeks_relative_to_last_frost',
      'The crop is sown in succession but states no outdoor sowing window, so the chain has nothing to run inside.',
    );
  }
  if (!SUCCESSION_MATURITY_BASES.includes(sowing.days_to_maturity_basis)) {
    push(
      'succession-path',
      'sowing.days_to_maturity_basis',
      `A ${sowing.days_to_maturity_basis} basis gives no span from sowing to harvest, so the last sowing that can still mature before the frost cannot be worked out.`,
    );
  }
  if (
    sowing.days_to_maturity_basis === 'transplant' &&
    sowing.sow_indoor_weeks_before_transplant === undefined
  ) {
    push(
      'succession-path',
      'sowing.sow_indoor_weeks_before_transplant',
      'Days to maturity are counted from transplanting, so the lead time under cover is the other half of the span from sowing to harvest, and it is missing.',
    );
  }
  checkSuccessionFitsWindow(record, push);
}

/**
 * The interval has to fit inside the window it repeats in.
 *
 * A crop whose sowing window is shorter than the gap between two sowings is a
 * crop the product would offer a succession task for exactly once, which is the
 * curated way of saying it is not sown in succession at all.
 */
function checkSuccessionFitsWindow(record: CropRecord, push: Push): void {
  const { sowing } = record;
  const window = sowing.sow_outdoor_weeks_relative_to_last_frost;
  const interval = sowing.succession_interval_days;
  if (window === undefined || interval === undefined) return;

  const windowDays = (window.max - window.min) * DAYS_PER_WEEK;
  if (interval.min > windowDays) {
    push(
      'succession-path',
      'sowing.succession_interval_days',
      `The gap between sowings is ${String(interval.min)} days and the outdoor sowing window is only ${String(windowDays)} days long, so a second sowing never fits inside it.`,
    );
  }
}

/** A late sowing is a direct sowing, so the record has to support one at all. */
function checkLateSowingIsSowable(sowing: CropRecord['sowing'], push: Push): void {
  if (!sowing.propagation_methods.includes('direct_sow')) {
    push(
      'late-sowing-path',
      'sowing.propagation_methods',
      'The crop states a late sowing but cannot be direct sown, and a late sowing is an outdoor sowing, so no sow.direct task would ever be generated from it.',
    );
  }
  if (sowing.sow_outdoor_weeks_relative_to_last_frost === undefined) {
    push(
      'late-sowing-path',
      'sowing.sow_outdoor_weeks_relative_to_last_frost',
      'The crop states a late sowing but no outdoor sowing window, and the late window is held off the front by the day the curated band shuts, so it has nothing to start behind.',
    );
  }
}

/**
 * The late window is dated by counting a span back from the frost.
 *
 * The same two facts the succession chain needs, and for the same reason: both
 * stop at the last sowing that still reaches picking, so a record that states
 * no span from sowing to harvest cannot date either of them.
 */
function checkLateSowingCanBeDated(sowing: CropRecord['sowing'], push: Push): void {
  if (!SUCCESSION_MATURITY_BASES.includes(sowing.days_to_maturity_basis)) {
    push(
      'late-sowing-path',
      'sowing.days_to_maturity_basis',
      `A ${sowing.days_to_maturity_basis} basis gives no span from sowing to harvest, so the last sowing that can still mature before the frost cannot be worked out.`,
    );
  }
  if (
    sowing.days_to_maturity_basis === 'transplant' &&
    sowing.sow_indoor_weeks_before_transplant === undefined
  ) {
    push(
      'late-sowing-path',
      'sowing.sow_indoor_weeks_before_transplant',
      'Days to maturity are counted from transplanting, so the lead time under cover is the other half of the span from sowing to harvest, and it is missing.',
    );
  }
}

/**
 * A crop that claims a late sowing has to be able to take one.
 *
 * `late_sowing_habit` is where the product's claim about sowing late in the
 * year lives, and only `none` and `not_curated` are not claims. This is the gate
 * on the two that offer a sowing: a record may not say a late sowing exists
 * unless the rest of the record can date it, because a claim nothing can act on
 * reads as curated and behaves as absent.
 *
 * Both habits need a direct sowing and a curated band to sit behind, and only
 * one of them needs a span from sowing to harvest. An overwintering autumn
 * sowing is dated from `sowing.germination_days`, which the schema requires of
 * every record, so there is nothing left for a gate to check on that side.
 */
function checkLateSowingPath(record: CropRecord, push: Push): void {
  const habit = record.sowing.late_sowing_habit;
  if (habit === 'none' || habit === 'not_curated') return;
  checkLateSowingIsSowable(record.sowing, push);
  if (habit === 'counted_back_from_frost') checkLateSowingCanBeDated(record.sowing, push);
}

/**
 * Safety asymmetry in the data, per plan section 7.7 point 4.
 *
 * Sowing a week late costs a week. Sowing a week early into a frost costs the
 * plant, so a tender crop may not carry a negative offset at all.
 */
function checkFrostSafety(record: CropRecord, push: Push): void {
  const tolerance = record.suitability.frost_tolerance;
  if (frostToleranceIndex(tolerance) < frostToleranceIndex('tender')) return;

  const outdoor = record.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (outdoor !== undefined && outdoor.min < 0) {
    push(
      'frost-safety',
      'sowing.sow_outdoor_weeks_relative_to_last_frost',
      `A ${tolerance} crop must not be sown outdoors before the last frost.`,
    );
  }
  const transplant = record.sowing.transplant_weeks_relative_to_last_frost;
  if (transplant !== undefined && transplant.min < 0) {
    push(
      'frost-safety',
      'sowing.transplant_weeks_relative_to_last_frost',
      `A ${tolerance} crop must not be planted out before the last frost.`,
    );
  }
}

/** The optimum germination band cannot sit below the minimum. */
function checkSoilTempOrder(record: CropRecord, push: Push): void {
  const { soil_temp_germination_min_c: minimum, soil_temp_germination_optimal_c: optimal } =
    record.sowing;
  if (minimum === undefined || optimal === undefined || optimal.min >= minimum) return;
  push(
    'soil-temp-order',
    'sowing.soil_temp_germination_optimal_c',
    `The optimum band starts at ${String(optimal.min)} C, below the stated minimum of ${String(minimum)} C.`,
  );
}

/**
 * The two spacings have to describe the same row, read at two moments.
 *
 * `sow_spacing_cm` is the gap between seeds and `spacing_in_row_cm` is the gap
 * between the plants that are left standing. Thinning only ever takes plants
 * out of a row, so the gap widens and never narrows, and a record whose sowing
 * figure is the wider of the two has the two numbers the wrong way round. That
 * is the mistake worth catching: both figures are a distance in centimetres in
 * the same field group, so nothing else would notice.
 *
 * A sowing figure on a crop that cannot be direct sown is the other half of the
 * same check. There is no line in the ground to space seed along for a crop
 * that is only ever started under cover, so the figure would be a number no
 * task could ever state.
 */
function checkSpacingPath(record: CropRecord, push: Push): void {
  const { sow_spacing_cm: sown, spacing_in_row_cm: standing } = record.sowing;
  if (sown === undefined) return;

  if (!record.sowing.propagation_methods.includes('direct_sow')) {
    push(
      'spacing-path',
      'sowing.sow_spacing_cm',
      'The crop cannot be direct sown, so there is no row of seed to space and no task that could state this figure.',
    );
  }
  if (standing === undefined) return;

  if (sown.min > standing.min || sown.max > standing.max) {
    push(
      'spacing-path',
      'sowing.sow_spacing_cm',
      `Seed is sown ${String(sown.min)} to ${String(sown.max)} cm apart and the plants stand ${String(standing.min)} to ${String(standing.max)} cm apart, so the row would have to close up as it is thinned. The two figures are the wrong way round.`,
    );
  }
}

/** Lifecycle and the perennial group must agree. Plan section 7.7 point 3. */
function checkLifecyclePerennial(record: CropRecord, push: Push): void {
  const isAnnual = ANNUAL_LIFECYCLES.includes(record.lifecycle);
  if (isAnnual && record.perennial !== null) {
    push(
      'lifecycle-perennial',
      'perennial',
      `A ${record.lifecycle} must not carry a perennial group.`,
    );
  }
  if (!isAnnual && record.perennial === null) {
    push('lifecycle-perennial', 'perennial', `A ${record.lifecycle} must carry a perennial group.`);
  }
}

/** A target for every stage reachable under cover, and none for a stage the record does not have. */
function checkGreenhouse(record: CropRecord, push: Push): void {
  if (record.greenhouse.targets.length === 0) return;

  const targeted = new Set(record.greenhouse.targets.map((target) => target.stage_key));
  const declared = new Set(record.stages.map((stage) => stage.stage_key));

  for (const stage of record.stages) {
    if (STAGES_WITHOUT_GREENHOUSE_TARGETS.includes(stage.stage_key)) continue;
    if (!targeted.has(stage.stage_key)) {
      push(
        'greenhouse-coverage',
        `greenhouse.targets.${stage.stage_key}`,
        'A greenhouse user would reach this stage and get silence. Either add a target row or empty the group.',
      );
    }
  }
  for (const target of record.greenhouse.targets) {
    if (!declared.has(target.stage_key)) {
      push(
        'greenhouse-coverage',
        `greenhouse.targets.${target.stage_key}`,
        'The target names a stage the crop does not have.',
      );
    }
    // The ventilation trigger is the top of the stage's own day band. Any other
    // value would be a second, uncited number.
    if (target.ventilation_trigger_temp_c !== target.air_temp_day_c.max) {
      push(
        'ventilation-trigger',
        `greenhouse.targets.${target.stage_key}.ventilation_trigger_temp_c`,
        `The trigger must equal the top of the day band, ${String(target.air_temp_day_c.max)} C, because that is the only figure the sources state.`,
      );
    }
  }
  if (record.greenhouse.sources.length < 1) {
    push(
      'greenhouse-citations',
      'greenhouse.sources',
      'A non-empty greenhouse group needs its own references.',
    );
  }
}

/**
 * An indoor-viable crop needs a light figure to compare a room against.
 *
 * Without one, `light.adjust` has nothing to reason over and an indoor user
 * gets a crop and no tasks. Plan section 7.7 point 3. The figure is
 * `sun_hours_min` rather than a greenhouse target, because the greenhouse group
 * is about temperature and humidity under cover and many indoor crops never see
 * one.
 */
function checkIndoorLightPath(record: CropRecord, push: Push): void {
  const viable = record.suitability.indoor_viable;
  if (viable === 'no') return;

  if (record.suitability.sun_hours_min <= 0) {
    push(
      'indoor-light-path',
      'suitability.sun_hours_min',
      `The crop is ${viable} but states no light requirement, so no light.adjust task can be generated.`,
    );
  }
  if (fieldConfidence(record.suitability, 'sun_hours_min') === 'low') {
    push(
      'indoor-light-path',
      'suitability.sun_hours_min',
      `The crop is ${viable} but its light requirement is low confidence, which the validator will reject, so no light.adjust task can be generated.`,
    );
  }
}

/** Every within-record rule, in the order a curator would read the record. */
const RECORD_RULES: readonly ((record: CropRecord, push: Push) => void)[] = [
  checkAppearance,
  checkFlowerSexes,
  checkFlowerSexPath,
  checkPollinationPath,
  checkTrainingPath,
  checkWaterConsistencyFaults,
  checkCommonNameCase,
  checkSunBandAgreement,
  checkStageSpine,
  checkStageFrostTolerance,
  checkStageDurationSum,
  checkContainers,
  checkMediumCoherence,
  checkSupportPath,
  checkPropagationCompleteness,
  checkDirectSownRoute,
  checkPlantingOutRoute,
  checkSuccessionPath,
  checkLateSowingPath,
  checkFrostSafety,
  checkHeatStages,
  checkHeatNightBand,
  checkHeatAboveGermination,
  checkSoilTempOrder,
  checkSpacingPath,
  checkLifecyclePerennial,
  checkGreenhouse,
  checkIndoorLightPath,
];

/** Everything that can be checked inside one record, beyond what Zod already enforces. */
function lintRecordConsistency(record: CropRecord): LintIssue[] {
  const issues: LintIssue[] = [];
  const push: Push = (rule, path, message) => {
    issues.push({ rule, crop: record.slug, path, message });
  };
  for (const rule of RECORD_RULES) rule(record, push);
  return issues;
}

/** Records one use of an enumerated value against the enumeration it came from. */
type Use = (enumName: string, value: string | number) => void;

/** The enumerations named directly on the record and in its four core field groups. */
function collectTopLevelEnums(record: CropRecord, use: Use): void {
  use('crop_family', record.crop_family);
  use('crop_category', record.crop_category);
  use('lifecycle', record.lifecycle);
  use('difficulty', record.difficulty);
  for (const sex of record.flower_sexes) use('flower_sex', sex);
  use('plant_archetype', record.appearance.archetype);
  use('leaf_tone', record.appearance.leaf);

  use('sun_requirement', record.suitability.sun_requirement);
  use('frost_tolerance', record.suitability.frost_tolerance);
  use('indoor_viable', record.suitability.indoor_viable);
  use('daylength_sensitivity', record.suitability.daylength_sensitivity);
  use('support_required', record.suitability.support_required);
  for (const kind of record.suitability.container_kinds) use('container_kind', kind);
  for (const medium of record.medium.media) use('growing_medium', medium);

  for (const method of record.sowing.propagation_methods) use('propagation_method', method);
  use('days_to_maturity_basis', record.sowing.days_to_maturity_basis);
  use('succession_habit', record.sowing.succession_habit);
  use('late_sowing_habit', record.sowing.late_sowing_habit);
  use('water_need', record.water.water_need);
  use('harvest_method', record.harvest.harvest_method);

  if (record.training !== null) {
    use('pinch_style', record.training.pinch_style);
    const habit = record.training.growth_habit;
    if (habit !== undefined) use('growth_habit', habit);
  }
}

/** The enumerations on the stage spine. */
function collectStageEnums(record: CropRecord, use: Use): void {
  for (const stage of record.stages) {
    use('stage_key', stage.stage_key);
    use('stage_entry_condition_kind', stage.entry_condition.kind);
    use('frost_tolerance', stage.frost_tolerance_at_stage);
    for (const action of stage.actions) use('stage_action', action);
    if (stage.entry_condition.kind === 'task_completed')
      use('task_family', stage.entry_condition.family);
  }
}

/** The enumerations the optional heat group carries, where the record has one. */
function collectHeatEnums(record: CropRecord, use: Use): void {
  if (record.heat === null) return;
  use('heat_stress_response', record.heat.response);
  for (const stage of record.heat.stages_at_risk) use('stage_key', stage);
  for (const relief of record.heat.relief) use('heat_relief', relief);
}

/** The enumerations inside the repeating blocks: stages, greenhouse targets, problems, regions. */
function collectCollectionEnums(record: CropRecord, use: Use): void {
  collectStageEnums(record, use);
  collectHeatEnums(record, use);

  for (const target of record.greenhouse.targets) {
    use('stage_key', target.stage_key);
    use('humidity_band', target.humidity_band);
    use('sun_requirement', target.light_requirement);
    use('confidence', target.confidence);
  }

  for (const problem of record.problems) {
    use('problem_kind', problem.kind);
    use('problem_severity', problem.severity);
    for (const stage of problem.stages_affected) use('stage_key', stage);
  }

  for (const override of record.regional_overrides) use('region_scope', override.scope);
}

/** One field group's own provenance: its confidence, every override, every tier, every resolution. */
function collectGroupProvenance(group: CitedGroup, use: Use): void {
  use('confidence', group.confidence);
  for (const confidence of Object.values(group.field_confidence)) use('confidence', confidence);
  for (const source of group.sources) use('source_tier', source.tier);
  for (const conflict of group.conflicts) use('conflict_resolution', conflict.resolution);
}

/** The two provenance-shaped groups that carry only part of it. */
function collectPartialProvenanceEnums(record: CropRecord, use: Use): void {
  for (const source of record.greenhouse.sources) use('source_tier', source.tier);
  for (const conflict of record.greenhouse.conflicts)
    use('conflict_resolution', conflict.resolution);
  if (record.perennial === null) return;
  use('confidence', record.perennial.confidence);
  for (const source of record.perennial.sources) use('source_tier', source.tier);
}

/** The enumerations every field group carries as provenance: confidence, tier, resolution. */
function collectProvenanceEnums(record: CropRecord, use: Use): void {
  for (const group of citedGroups(record)) collectGroupProvenance(group, use);
  collectPartialProvenanceEnums(record, use);
}

/** Every enumerated value the record actually uses, keyed by the enumeration it came from. */
function collectEnumUsage(record: CropRecord, usage: Map<string, Set<string>>): void {
  const use: Use = (enumName, value) => {
    const values = usage.get(enumName) ?? new Set<string>();
    values.add(String(value));
    usage.set(enumName, values);
  };

  collectTopLevelEnums(record, use);
  collectCollectionEnums(record, use);
  collectProvenanceEnums(record, use);
}

/** What the whole-set checks remember about the records already walked. */
interface CrossSetRegistry {
  /** Slug to the record that claimed it, so a second claim is a duplicate. */
  readonly bySlug: Map<string, string>;
  /** Scientific name to the slug that covers it, so cultivars cannot split into two records. */
  readonly byScientificName: Map<string, string>;
  /** Family to the frost tolerance index of each member, for the spread check. */
  readonly familyTolerance: Map<CropFamily, { crop: string; index: number }[]>;
  /** Source URL to the tier and publisher first seen for it. */
  readonly sourceIdentity: Map<string, { crop: string; tier: number; publisher: string }>;
  /** Problem name to the kind and severity first seen for it. */
  readonly problemIdentity: Map<string, { crop: string; kind: string; severity: string }>;
  /** Silhouette and both colours to the slug that claimed that exact drawing. */
  readonly drawing: Map<string, string>;
}

function emptyRegistry(): CrossSetRegistry {
  return {
    bySlug: new Map(),
    byScientificName: new Map(),
    familyTolerance: new Map(),
    sourceIdentity: new Map(),
    problemIdentity: new Map(),
    drawing: new Map(),
  };
}

/** One slug and one species per record, checked against everything already walked. */
function checkIdentity(record: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];

  if (registry.bySlug.has(record.slug)) {
    issues.push({
      rule: 'unique-slug',
      crop: record.slug,
      path: 'slug',
      message: 'Two records share this slug.',
    });
  }
  registry.bySlug.set(record.slug, record.slug);

  const sameSpecies = registry.byScientificName.get(record.scientific_name);
  if (sameSpecies !== undefined) {
    issues.push({
      rule: 'unique-species',
      crop: record.slug,
      path: 'scientific_name',
      message: `${sameSpecies} already covers ${record.scientific_name}. Cultivars belong in one record, not two.`,
    });
  }
  registry.byScientificName.set(record.scientific_name, record.slug);

  const family = registry.familyTolerance.get(record.crop_family) ?? [];
  family.push({
    crop: record.slug,
    index: frostToleranceIndex(record.suitability.frost_tolerance),
  });
  registry.familyTolerance.set(record.crop_family, family);

  return issues;
}

/** One URL is one reference at one tier, because the tier decides the confidence. */
function checkSourceIdentity(record: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];
  const allSources = [
    ...citedGroups(record).flatMap((group) => group.sources),
    ...record.greenhouse.sources,
    ...(record.perennial?.sources ?? []),
  ];

  for (const source of allSources) {
    const known = registry.sourceIdentity.get(source.url);
    if (known === undefined) {
      registry.sourceIdentity.set(source.url, {
        crop: record.slug,
        tier: source.tier,
        publisher: source.publisher,
      });
      continue;
    }
    if (known.tier !== source.tier || known.publisher !== source.publisher) {
      issues.push({
        rule: 'source-identity',
        crop: record.slug,
        path: 'sources',
        message: `${source.url} is recorded here as tier ${String(source.tier)} from ${source.publisher}, and in ${known.crop} as tier ${String(known.tier)} from ${known.publisher}. One reference cannot be two tiers, because the tier decides the confidence.`,
      });
    }
  }

  return issues;
}

/** One named problem is one kind at one severity, whichever record mentions it. */
function checkProblemIdentity(record: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];

  for (const problem of record.problems) {
    const known = registry.problemIdentity.get(problem.name);
    if (known === undefined) {
      registry.problemIdentity.set(problem.name, {
        crop: record.slug,
        kind: problem.kind,
        severity: problem.severity,
      });
      continue;
    }
    if (known.kind !== problem.kind || known.severity !== problem.severity) {
      issues.push({
        rule: 'problem-identity',
        crop: record.slug,
        path: `problems.${problem.name}`,
        message: `${problem.name} is a ${problem.kind} of ${problem.severity} severity here, and a ${known.kind} of ${known.severity} severity in ${known.crop}.`,
      });
    }
  }

  return issues;
}

/**
 * Two crops on one silhouette must not be the same drawing.
 *
 * Eleven shapes carry forty crops, and the design system accepts that knowingly
 * on one condition, which the density card states outright: a beetroot and a
 * radish are the same silhouette in different colours. Without this rule the two
 * colour fields are a pair of values nobody has to think about, and the
 * mitigation is a sentence on a card rather than a fact about the set.
 * are the same silhouette in different colours. Without this rule the two colour
 * fields are a pair of values nobody has to think about, and the mitigation is a
 * sentence on a card rather than a fact about the set.
 *
 * It compares both colours together, because either one on its own is enough to
 * tell two plants apart. It cannot promise the difference is visible on every
 * archetype: five of the eleven paint nothing from `crop_part`, so on those the
 * leaf tone is doing all the work. That is a gap in the glyph set rather than
 * something this rule can close.
 */
function checkSharedSilhouette(record: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const drawing = `${record.appearance.archetype}:${record.appearance.leaf}:${record.appearance.crop_part}`;
  const known = registry.drawing.get(drawing);
  registry.drawing.set(drawing, known ?? record.slug);
  if (known === undefined) return [];

  return [
    {
      rule: 'shared-silhouette',
      crop: record.slug,
      path: 'appearance',
      message: `${known} is already drawn as a ${record.appearance.archetype} in these two colours, so the two crops would be one drawing. Give this record a leaf tone or a crop part colour of its own.`,
    },
  ];
}

/** A family whose members span too many frost bands is a transcription error, not botany. */
function checkFamilySpread(registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];

  for (const [family, members] of registry.familyTolerance) {
    if (members.length < 2) continue;
    const indices = members.map((member) => member.index);
    const spread = Math.max(...indices) - Math.min(...indices);
    if (spread > MAX_FROST_TOLERANCE_SPREAD_WITHIN_FAMILY) {
      issues.push({
        rule: 'family-frost-tolerance',
        crop: members.map((member) => member.crop).join(', '),
        path: 'suitability.frost_tolerance',
        message: `The ${family} family spans ${String(spread)} frost tolerance bands, which is wider than a real family and is almost certainly a transcription error.`,
      });
    }
  }

  return issues;
}

/**
 * The checks that need the whole set, which is what most nearly substitutes for
 * a second expert. Plan section 7.7 point 3.
 */
export function lintCropSet(records: readonly CropRecord[]): LintIssue[] {
  const issues: LintIssue[] = [];
  const usage = new Map<string, Set<string>>();
  const registry = emptyRegistry();

  for (const record of records) {
    issues.push(...lintBounds(record));
    issues.push(...lintRecordConsistency(record));
    collectEnumUsage(record, usage);
    issues.push(...checkIdentity(record, registry));
    issues.push(...checkSourceIdentity(record, registry));
    issues.push(...checkProblemIdentity(record, registry));
    issues.push(...checkSharedSilhouette(record, registry));
  }

  issues.push(...checkFamilySpread(registry));
  issues.push(...lintEnumCoverage(usage));
  return issues;
}

/**
 * Every enumerated value used exists, and every declared value is used or is
 * written down as reserved. Plan section 7.7 point 3, third new rule.
 *
 * Only crop-scope enumerations are checked in the reverse direction. A database
 * or engine enumeration is not exercised by a crop record, so demanding a crop
 * use `task_status: cancelled` would be nonsense.
 */
/** Everything the records used against one enumeration: it exists, and every value is legal. */
function checkUsedValues(enumName: string, used: ReadonlySet<string>): LintIssue[] {
  const definition = ENUM_DEFINITIONS[enumName];
  if (definition === undefined) {
    return [
      {
        rule: 'enum-exists',
        crop: '(set)',
        path: enumName,
        message: 'The records use an enumeration that does not exist in data/enums/.',
      },
    ];
  }

  const issues: LintIssue[] = [];
  const declared = new Set(definition.values.map((value) => String(value.value)));
  for (const value of used) {
    if (declared.has(value)) continue;
    issues.push({
      rule: 'enum-exists',
      crop: '(set)',
      path: `${enumName}.${value}`,
      message:
        'The records use a value that is not declared. Follow the extension procedure in docs/enum-extension.md.',
    });
  }
  for (const value of definition.values) {
    if (value.reserved === null || !used.has(String(value.value))) continue;
    issues.push({
      rule: 'enum-reserved',
      crop: '(set)',
      path: `${enumName}.${String(value.value)}`,
      message: 'The value is marked reserved but a record uses it. Remove the reserved note.',
    });
  }
  return issues;
}

/** The reverse direction: a declared crop-scope value is used, or it says why it is not. */
function checkDeclaredValues(usage: Map<string, Set<string>>): LintIssue[] {
  const issues: LintIssue[] = [];

  for (const definition of Object.values(ENUM_DEFINITIONS)) {
    if (definition.scope !== 'crop') continue;
    const used = usage.get(definition.name) ?? new Set<string>();
    for (const value of definition.values) {
      if (used.has(String(value.value)) || value.reserved !== null) continue;
      issues.push({
        rule: 'enum-unused',
        crop: '(set)',
        path: `${definition.name}.${String(value.value)}`,
        message:
          'No record uses this value and it carries no reserved note. Add the note or add a record that needs it.',
      });
    }
  }

  return issues;
}

function lintEnumCoverage(usage: Map<string, Set<string>>): LintIssue[] {
  const issues: LintIssue[] = [];

  for (const [enumName, used] of usage) {
    issues.push(...checkUsedValues(enumName, used));
  }
  issues.push(...checkDeclaredValues(usage));

  return issues;
}

/** Formats issues for a terminal, grouped by crop so a curator can work through one file at a time. */
export function formatLintIssues(issues: readonly LintIssue[]): string {
  if (issues.length === 0) return 'No consistency issues.';
  const byCrop = new Map<string, LintIssue[]>();
  for (const issue of issues) {
    const list = byCrop.get(issue.crop) ?? [];
    list.push(issue);
    byCrop.set(issue.crop, list);
  }
  const lines: string[] = [];
  for (const [crop, list] of byCrop) {
    lines.push(`${crop}:`);
    for (const issue of list) {
      lines.push(`  [${issue.rule}] ${issue.path}`);
      lines.push(`      ${issue.message}`);
    }
  }
  lines.push('');
  lines.push(`${String(issues.length)} issue${issues.length === 1 ? '' : 's'}.`);
  return lines.join('\n');
}

/** Kept so the exhaustive-switch helper is exercised where new stage kinds land. */
export function describeEntryCondition(
  condition: CropRecord['stages'][number]['entry_condition'],
): string {
  switch (condition.kind) {
    case 'task_completed':
      return `once the ${condition.family} task is done`;
    case 'user_observation':
      return `once you answer "${condition.prompt}"`;
    case 'elapsed_days':
      return `after ${String(condition.days)} days`;
    case 'date_relative_to_frost':
      return condition.weeks_after_last_frost === undefined
        ? `${String(condition.weeks_after_first_frost ?? 0)} weeks from the first autumn frost`
        : `${String(condition.weeks_after_last_frost)} weeks from the last spring frost`;
    case 'soil_temp_reached':
      return `once the soil reaches ${String(condition.soil_temp_c)} C`;
    case 'photoperiod_reached':
      return `once the day is ${String(condition.daylight_hours)} hours long`;
    default:
      return assertNever(condition, 'stage entry condition');
  }
}
