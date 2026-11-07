import {
  CARD_BODY_MAX_CHARS,
  ENUM_DEFINITIONS,
  FROST_TOLERANCE_VALUES,
  STAGE_KEY_VALUES,
  TEMPERATURE_UNIT_VALUES,
  UNIT_SYSTEM_VALUES,
  mediaForContainer,
  renderMeasurementProse,
  unitPreferencesOf,
  type ContainerKind,
  type CropCategory,
  type CropFamily,
  type DaysToMaturityBasis,
  type PlantArchetype,
  type StageKey,
  type TaskFamily,
  DAYS_PER_WEEK,
} from '@trellis/domain';
import { z } from 'zod';

import { FAMILY_MIN_ROOTING_DEPTH_CM, SUN_HOURS_BY_REQUIREMENT } from './bounds.js';
import { lintBounds } from './lint/bounds.js';
import type { LintIssue } from './lint/lint-issue.js';
import {
  cropRecordSchema,
  fieldConfidence,
  GARDENER_PROSE,
  type CropRecord,
  type CropStage,
} from './schema.js';
import { findUnrenderablePlaceholder, unrenderablePlaceholderMessage } from './unit-tokens.js';

type CitedGroup = Pick<
  CropRecord['suitability'],
  'confidence' | 'field_confidence' | 'sources' | 'conflicts'
>;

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

export type { LintIssue };

const MAX_FROST_TOLERANCE_SPREAD_WITHIN_FAMILY = 2;

// The opening flush on a cucurbit is male and drops, which reads as failure to a beginner.
const FLOWER_SEX_WORRY_STAGE: StageKey = 'flowering';

const STAGES_WITHOUT_GREENHOUSE_TARGETS: readonly StageKey[] = ['senescence', 'dormant'];

const DAYS_TO_MATURITY_ANCHOR: Readonly<Record<DaysToMaturityBasis, StageKey | null>> = {
  sowing: 'sown',
  transplant: 'vegetative',
  last_frost: null,
  bud_break: 'bud_break',
  planting_year: null,
};

const DAYS_TO_MATURITY_TERMINAL_STAGE: StageKey = 'harvest';

const SUCCESSION_MATURITY_BASES: readonly DaysToMaturityBasis[] = ['sowing', 'transplant'];

const ANNUAL_LIFECYCLES: readonly string[] = ['annual', 'biennial'];

function stageIndex(stage: StageKey): number {
  return STAGE_KEY_VALUES.indexOf(stage);
}

function frostToleranceIndex(value: string): number {
  return FROST_TOLERANCE_VALUES.indexOf(value as (typeof FROST_TOLERANCE_VALUES)[number]);
}

type Push = (rule: string, path: string, message: string) => void;

function checkNameCase(name: string, path: string, push: Push): void {
  const [first] = name;
  if (first === undefined || first === first.toUpperCase()) return;
  push(
    'common-name-case',
    path,
    `"${name}" starts lower case. A name is stored as it is written at the head of a line, and every generator lowers it for use inside a sentence.`,
  );
}

function checkCommonNameCase(record: CropRecord, push: Push): void {
  checkNameCase(record.common_name, 'common_name', push);
  for (const [country, name] of Object.entries(record.regional_names ?? {})) {
    checkNameCase(name, `regional_names.${country}`, push);
  }
}

function checkRegionalNames(record: CropRecord, push: Push): void {
  for (const [country, name] of Object.entries(record.regional_names ?? {})) {
    if (name !== record.common_name) continue;
    push(
      'regional-name-differs',
      `regional_names.${country}`,
      `"${name}" is already the common name, which is the name in every country this list leaves out.`,
    );
  }
}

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

const ARCHETYPES_BY_CATEGORY: Partial<Record<CropCategory, readonly PlantArchetype[]>> = {
  vegetable_root: ['root', 'tuber', 'allium'],
  vegetable_leaf: ['rosette', 'micro', 'brassica', 'allium'],
  herb: ['herb'],
  flowering_annual: ['flower'],
  tree_fruit: ['tree'],
};

function checkAppearance(record: CropRecord, push: Push): void {
  const allowed = ARCHETYPES_BY_CATEGORY[record.crop_category];
  if (allowed === undefined || allowed.includes(record.appearance.archetype)) return;
  push(
    'appearance-category',
    'appearance.archetype',
    `A ${record.crop_category} crop is drawn as ${allowed.join(' or ')}, not as ${record.appearance.archetype}.`,
  );
}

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

function lacksDurationBeforeLook(stage: CropStage, next: CropStage): boolean {
  return (
    stage.typical_duration_days === undefined && next.entry_condition.kind === 'user_observation'
  );
}

function checkDurationBeforeObservation(record: CropRecord, push: Push): void {
  record.stages.forEach((stage, index) => {
    const next = record.stages[index + 1];
    if (next === undefined || !lacksDurationBeforeLook(stage, next)) return;
    push(
      'stage-duration-before-observation',
      `stages.${stage.stage_key}.typical_duration_days`,
      `The ${stage.stage_key} stage is followed by ${next.stage_key}, which waits on the gardener's look, so it needs a duration or the question is never asked.`,
    );
  });
}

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

const PLOT_ONLY: readonly ContainerKind[] = ['plot'];

function checkMediumCoherence(record: CropRecord, push: Push): void {
  const { media } = record.medium;
  const kinds = record.suitability.container_suitable
    ? record.suitability.container_kinds
    : PLOT_ONLY;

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

const UNDER_COVER_ONLY_FAMILIES: readonly TaskFamily[] = ['transplant'];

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

function underCoverOnlyGate(condition: CropStage['entry_condition']): boolean {
  return (
    condition.kind === 'task_completed' && UNDER_COVER_ONLY_FAMILIES.includes(condition.family)
  );
}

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

function checkLateSowingPath(record: CropRecord, push: Push): void {
  const habit = record.sowing.late_sowing_habit;
  if (habit === 'none' || habit === 'not_curated') return;
  checkLateSowingIsSowable(record.sowing, push);
  if (habit === 'counted_back_from_frost') checkLateSowingCanBeDated(record.sowing, push);
}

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

function checkSoilTempOrder(record: CropRecord, push: Push): void {
  checkOptimumAboveMinimum(record, push);
  checkMaximumAboveOptimum(record, push);
}

function checkOptimumAboveMinimum(record: CropRecord, push: Push): void {
  const { soil_temp_germination_min_c: minimum, soil_temp_germination_optimal_c: optimal } =
    record.sowing;
  if (minimum === undefined || optimal === undefined || optimal.min >= minimum) return;
  push(
    'soil-temp-order',
    'sowing.soil_temp_germination_optimal_c',
    `The optimum band starts at ${String(optimal.min)} C, below the stated minimum of ${String(minimum)} C.`,
  );
}

function checkMaximumAboveOptimum(record: CropRecord, push: Push): void {
  const { soil_temp_germination_max_c: maximum, soil_temp_germination_optimal_c: optimal } =
    record.sowing;
  if (maximum === undefined || optimal === undefined || maximum >= optimal.max) return;
  push(
    'soil-temp-order',
    'sowing.soil_temp_germination_max_c',
    `The germination maximum of ${String(maximum)} C is below the top of the optimum band, ${String(optimal.max)} C.`,
  );
}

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

function checkRowSpacingWidth(record: CropRecord, push: Push): void {
  const { row_spacing_cm: row, spacing_in_row_cm: standing } = record.sowing;
  if (row === undefined || standing === undefined || row.max >= standing.max) return;
  push(
    'spacing-path',
    'sowing.row_spacing_cm',
    `The rows run ${String(row.max)} cm apart at their widest and the plants stand ${String(standing.max)} cm apart in the row, so the path a person walks down is narrower than the gap between two plants beside it. The two figures are the wrong way round, or one of them is still in inches.`,
  );
}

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

const EVERY_UNIT_SETTING = UNIT_SYSTEM_VALUES.flatMap((length) =>
  TEMPERATURE_UNIT_VALUES.map((temperature) => unitPreferencesOf(length, temperature)),
);

function renderedPromptLength(prompt: string): number {
  return Math.max(
    ...EVERY_UNIT_SETTING.map((units) => renderMeasurementProse(prompt, units).length),
  );
}

const STAGE_KEYED = z.object({ stage_key: z.string() });

function entrySegment(entry: unknown, index: number): string {
  const keyed = STAGE_KEYED.safeParse(entry);
  return keyed.success ? `.${keyed.data.stage_key}` : `[${String(index)}]`;
}

type ProseVisitor = (text: string, path: string) => void;

function visitProseValue(value: unknown, path: string, visit: ProseVisitor): void {
  if (typeof value === 'string') visit(value, path);
}

function unwrapped(schema: z.ZodType): z.core.$ZodType | null {
  if (schema instanceof z.ZodOptional) return schema.unwrap();
  if (schema instanceof z.ZodNullable) return schema.unwrap();
  if (schema instanceof z.ZodDefault) return schema.unwrap();
  return null;
}

function walkUnion(schema: z.ZodType, value: unknown, path: string, visit: ProseVisitor): void {
  if (!(schema instanceof z.ZodUnion)) return;
  for (const option of schema.options) walkProse(option, value, path, visit);
}

function walkArray(schema: z.ZodType, value: unknown, path: string, visit: ProseVisitor): void {
  if (!(schema instanceof z.ZodArray)) return;
  if (!Array.isArray(value)) return;
  const entries: readonly unknown[] = value;
  entries.forEach((entry, index) => {
    walkProse(schema.element, entry, `${path}${entrySegment(entry, index)}`, visit);
  });
}

function childPath(path: string, key: string): string {
  return path === '' ? key : `${path}.${key}`;
}

function fieldsOf(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null) return null;
  return { ...value };
}

function walkObject(schema: z.ZodType, value: unknown, path: string, visit: ProseVisitor): void {
  if (!(schema instanceof z.ZodObject)) return;
  const fields = fieldsOf(value);
  if (fields === null) return;
  const shape = schema.shape as Record<string, z.core.$ZodType>;
  for (const [key, field] of Object.entries(shape)) {
    walkProse(field, fields[key], childPath(path, key), visit);
  }
}

function walkContainer(schema: z.ZodType, value: unknown, path: string, visit: ProseVisitor): void {
  walkUnion(schema, value, path, visit);
  walkArray(schema, value, path, visit);
  walkObject(schema, value, path, visit);
}

function walkProse(
  schema: z.core.$ZodType,
  value: unknown,
  path: string,
  visit: ProseVisitor,
): void {
  if (!(schema instanceof z.ZodType)) return;
  if (schema.description === GARDENER_PROSE) {
    visitProseValue(value, path, visit);
    return;
  }
  const inner = unwrapped(schema);
  if (inner !== null) {
    walkProse(inner, value, path, visit);
    return;
  }
  walkContainer(schema, value, path, visit);
}

function checkMeasurementPlaceholders(record: CropRecord, push: Push): void {
  walkProse(cropRecordSchema, record, '', (text, path) => {
    const found = findUnrenderablePlaceholder(text);
    if (found === null) return;
    push('measurement-placeholder', path, unrenderablePlaceholderMessage(found));
  });
}

export interface ProseRenderFailure {
  readonly path: string;
  readonly message: string;
}

function renderFailure(text: string, path: string): ProseRenderFailure | null {
  for (const units of EVERY_UNIT_SETTING) {
    try {
      renderMeasurementProse(text, units);
    } catch (error) {
      return { path, message: error instanceof Error ? error.message : String(error) };
    }
  }
  return null;
}

export function findProseThatWillNotRender(record: CropRecord): readonly ProseRenderFailure[] {
  const failures: ProseRenderFailure[] = [];
  walkProse(cropRecordSchema, record, '', (text, path) => {
    const failure = renderFailure(text, path);
    if (failure !== null) failures.push(failure);
  });
  return failures;
}

function checkPromptLength(stageKey: string, field: string, prompt: string, push: Push): void {
  if (findUnrenderablePlaceholder(prompt) !== null) return;
  const rendered = renderedPromptLength(prompt);
  if (rendered <= CARD_BODY_MAX_CHARS) return;
  push(
    'observation-prompt-length',
    `stages.${stageKey}.${field}.prompt`,
    `A stage observation is the whole of a task card body, which holds ${String(CARD_BODY_MAX_CHARS)} characters, and this one reads as ${String(rendered)}.`,
  );
}

function checkStagePrompts(stage: CropRecord['stages'][number], push: Push): void {
  const conditions = [
    ['entry_condition', stage.entry_condition],
    ['entry_condition_direct_sown', stage.entry_condition_direct_sown],
  ] as const;
  for (const [field, condition] of conditions) {
    if (condition?.kind !== 'user_observation') continue;
    checkPromptLength(stage.stage_key, field, condition.prompt, push);
  }
}

function checkObservationPrompts(record: CropRecord, push: Push): void {
  for (const stage of record.stages) checkStagePrompts(stage, push);
}

const RECORD_RULES: readonly ((record: CropRecord, push: Push) => void)[] = [
  checkAppearance,
  checkFlowerSexes,
  checkFlowerSexPath,
  checkPollinationPath,
  checkTrainingPath,
  checkWaterConsistencyFaults,
  checkCommonNameCase,
  checkRegionalNames,
  checkSunBandAgreement,
  checkStageSpine,
  checkStageFrostTolerance,
  checkStageDurationSum,
  checkDurationBeforeObservation,
  checkMeasurementPlaceholders,
  checkObservationPrompts,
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
  checkRowSpacingWidth,
  checkLifecyclePerennial,
  checkGreenhouse,
  checkIndoorLightPath,
];

function lintRecordConsistency(record: CropRecord): LintIssue[] {
  const issues: LintIssue[] = [];
  const push: Push = (rule, path, message) => {
    issues.push({ rule, crop: record.slug, path, message });
  };
  for (const rule of RECORD_RULES) rule(record, push);
  return issues;
}

type Use = (enumName: string, value: string | number) => void;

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

function collectHeatEnums(record: CropRecord, use: Use): void {
  if (record.heat === null) return;
  use('heat_stress_response', record.heat.response);
  for (const stage of record.heat.stages_at_risk) use('stage_key', stage);
  for (const relief of record.heat.relief) use('heat_relief', relief);
}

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

function collectGroupProvenance(group: CitedGroup, use: Use): void {
  use('confidence', group.confidence);
  for (const confidence of Object.values(group.field_confidence)) use('confidence', confidence);
  for (const source of group.sources) use('source_tier', source.tier);
  for (const conflict of group.conflicts) use('conflict_resolution', conflict.resolution);
}

function collectPartialProvenanceEnums(record: CropRecord, use: Use): void {
  for (const source of record.greenhouse.sources) use('source_tier', source.tier);
  for (const conflict of record.greenhouse.conflicts)
    use('conflict_resolution', conflict.resolution);
  if (record.perennial === null) return;
  use('confidence', record.perennial.confidence);
  for (const source of record.perennial.sources) use('source_tier', source.tier);
}

function collectProvenanceEnums(record: CropRecord, use: Use): void {
  for (const group of citedGroups(record)) collectGroupProvenance(group, use);
  collectPartialProvenanceEnums(record, use);
}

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

interface CrossSetRegistry {
  readonly bySlug: Map<string, string>;
  readonly byScientificName: Map<string, string>;
  readonly familyTolerance: Map<CropFamily, { crop: string; index: number }[]>;
  readonly sourceIdentity: Map<string, { crop: string; tier: number; publisher: string }>;
  readonly problemIdentity: Map<string, { crop: string; kind: string; severity: string }>;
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
        'The records use a value that is not declared. Follow the extension procedure in tools/codegen/README.md.',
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
