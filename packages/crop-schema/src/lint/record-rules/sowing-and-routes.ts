import { DAYS_PER_WEEK, type DaysToMaturityBasis, type TaskFamily } from '@trellis/domain';
import type { CropRecord, CropStage } from '../../schema.js';
import { frostToleranceIndex } from '../frost-tolerance.js';
import type { Push } from './record-rule.js';

const SUCCESSION_MATURITY_BASES: readonly DaysToMaturityBasis[] = ['sowing', 'transplant'];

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

export {
  checkDirectSownRoute,
  checkFrostSafety,
  checkLateSowingPath,
  checkPlantingOutRoute,
  checkPropagationCompleteness,
  checkRowSpacingWidth,
  checkSoilTempOrder,
  checkSpacingPath,
  checkSuccessionPath,
};
