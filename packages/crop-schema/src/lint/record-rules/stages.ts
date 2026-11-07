import {
  CARD_BODY_MAX_CHARS,
  STAGE_KEY_VALUES,
  renderMeasurementProse,
  type DaysToMaturityBasis,
  type StageKey,
} from '@trellis/domain';
import type { CropRecord, CropStage } from '../../schema.js';
import { findUnrenderablePlaceholder } from '../../unit-tokens.js';
import { frostToleranceIndex } from '../frost-tolerance.js';
import { EVERY_UNIT_SETTING } from '../prose.js';
import type { Push } from './record-rule.js';

const STAGES_WITHOUT_GREENHOUSE_TARGETS: readonly StageKey[] = ['senescence', 'dormant'];

const DAYS_TO_MATURITY_ANCHOR: Readonly<Record<DaysToMaturityBasis, StageKey | null>> = {
  sowing: 'sown',
  transplant: 'vegetative',
  last_frost: null,
  bud_break: 'bud_break',
  planting_year: null,
};

const DAYS_TO_MATURITY_TERMINAL_STAGE: StageKey = 'harvest';

function stageIndex(stage: StageKey): number {
  return STAGE_KEY_VALUES.indexOf(stage);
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

function renderedPromptLength(prompt: string): number {
  return Math.max(
    ...EVERY_UNIT_SETTING.map((units) => renderMeasurementProse(prompt, units).length),
  );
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

export {
  checkDurationBeforeObservation,
  checkGreenhouse,
  checkHeatStages,
  checkObservationPrompts,
  checkStageDurationSum,
  checkStageFrostTolerance,
  checkStageSpine,
  checkSupportPath,
};
