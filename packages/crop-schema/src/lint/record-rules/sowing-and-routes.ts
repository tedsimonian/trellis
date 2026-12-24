import { DAYS_PER_WEEK, type DaysToMaturityBasis, type TaskFamily } from '@trellis/domain';
import { startsFromPlantingStock, type CropRecord, type CropStage } from '../../schema.js';
import { frostToleranceIndex } from '../frost-tolerance.js';
import type { Push } from './record-rule.js';

const SUCCESSION_MATURITY_BASES: readonly DaysToMaturityBasis[] = ['sowing', 'transplant'];

const UNDER_COVER_ONLY_FAMILIES: readonly TaskFamily[] = ['transplant'];

function checkDirectSownRoute(crop: CropRecord, push: Push): void {
  const directSown = crop.sowing.propagation_methods.includes('direct_sow');
  for (const stage of crop.stages) {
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

function checkPlantingOutRoute(crop: CropRecord, push: Push): void {
  if (!crop.sowing.propagation_methods.includes('sow_indoor_transplant')) return;
  if (!crop.stages.some((stage) => underCoverOnlyGate(stage.entry_condition))) {
    push(
      'planting-out-route',
      'stages',
      'The crop is raised under cover and no stage is entered by a completed transplant, so the plant can never be planted out and would be picked from while the record still says it is in a tray.',
    );
  }
  if (!crop.stages.some((stage) => stage.actions.includes('harden_off'))) {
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

function checkDirectSowFields(crop: CropRecord, push: Push): void {
  const { sowing } = crop;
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

function checkPropagationCompleteness(crop: CropRecord, push: Push): void {
  const { sowing } = crop;
  checkDirectSowFields(crop, push);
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

function checkSuccessionPath(crop: CropRecord, push: Push): void {
  const { sowing } = crop;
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
  checkSuccessionFitsWindow(crop, push);
}

function checkSuccessionFitsWindow(crop: CropRecord, push: Push): void {
  const { sowing } = crop;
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

function checkLateSowingPath(crop: CropRecord, push: Push): void {
  const habit = crop.sowing.late_sowing_habit;
  if (habit === 'none' || habit === 'not_curated') return;
  checkLateSowingIsSowable(crop.sowing, push);
  if (habit === 'counted_back_from_frost') checkLateSowingCanBeDated(crop.sowing, push);
}

function checkFrostWindow(
  weeks: CropRecord['sowing']['sow_outdoor_weeks_relative_to_last_frost'],
  finding: { readonly path: string; readonly message: string },
  push: Push,
): void {
  if (weeks === undefined || weeks.min >= 0) return;
  push('frost-safety', finding.path, finding.message);
}

function checkTenderWindows(crop: CropRecord, tolerance: string, push: Push): void {
  checkFrostWindow(
    crop.sowing.sow_outdoor_weeks_relative_to_last_frost,
    {
      path: 'sowing.sow_outdoor_weeks_relative_to_last_frost',
      message: `A ${tolerance} crop must not be sown outdoors before the last frost.`,
    },
    push,
  );
  checkFrostWindow(
    crop.sowing.transplant_weeks_relative_to_last_frost,
    {
      path: 'sowing.transplant_weeks_relative_to_last_frost',
      message: `A ${tolerance} crop must not be planted out before the last frost.`,
    },
    push,
  );
  checkFrostWindow(
    crop.sowing.plant_weeks_relative_to_last_frost,
    {
      path: 'sowing.plant_weeks_relative_to_last_frost',
      message: `A ${tolerance} crop must not be planted before the last frost.`,
    },
    push,
  );
}

function checkFrostSafety(crop: CropRecord, push: Push): void {
  const tolerance = crop.suitability.frost_tolerance;
  if (frostToleranceIndex(tolerance) < frostToleranceIndex('tender')) return;
  checkTenderWindows(crop, tolerance, push);
}

function checkStockWindow(crop: CropRecord, push: Push): void {
  const spring = crop.sowing.plant_weeks_relative_to_last_frost !== undefined;
  const autumn = crop.sowing.plant_weeks_relative_to_first_frost !== undefined;
  if (spring !== autumn) return;
  push(
    'plant-stock-path',
    'sowing.plant_weeks_relative_to_last_frost',
    'A crop planted as pieces, cloves, sets or crowns needs one planting window, either from the last spring frost or from the first autumn frost.',
  );
}

function checkStockField(
  value: CropRecord['sowing']['plant_depth_mm'] | CropRecord['sowing']['planting_piece'],
  finding: { readonly path: string; readonly message: string },
  push: Push,
): void {
  if (value !== undefined) return;
  push('plant-stock-path', finding.path, finding.message);
}

function checkAutumnHardiness(crop: CropRecord, push: Push): void {
  if (crop.sowing.plant_weeks_relative_to_first_frost === undefined) return;
  if (frostToleranceIndex(crop.suitability.frost_tolerance) <= frostToleranceIndex('half_hardy')) {
    return;
  }
  push(
    'plant-stock-path',
    'suitability.frost_tolerance',
    'An autumn planting stays in the ground over winter, so the crop must be at least half hardy.',
  );
}

function checkPlantStockPath(crop: CropRecord, push: Push): void {
  if (!startsFromPlantingStock(crop)) return;
  checkStockWindow(crop, push);
  checkStockField(
    crop.sowing.plant_depth_mm,
    {
      path: 'sowing.plant_depth_mm',
      message:
        'A crop planted as pieces, cloves, sets or crowns needs the depth those pieces go in.',
    },
    push,
  );
  checkStockField(
    crop.sowing.planting_piece,
    {
      path: 'sowing.planting_piece',
      message:
        'A crop planted as pieces, cloves, sets or crowns needs the name of what the gardener plants.',
    },
    push,
  );
  checkStockField(
    crop.sowing.spacing_in_row_cm,
    {
      path: 'sowing.spacing_in_row_cm',
      message:
        'A crop planted as pieces, cloves, sets or crowns needs the spacing the planting card states.',
    },
    push,
  );
  checkAutumnHardiness(crop, push);
}

function checkSoilTempOrder(crop: CropRecord, push: Push): void {
  checkOptimumAboveMinimum(crop, push);
  checkMaximumAboveOptimum(crop, push);
}

function checkOptimumAboveMinimum(crop: CropRecord, push: Push): void {
  const { soil_temp_germination_min_c: minimum, soil_temp_germination_optimal_c: optimal } =
    crop.sowing;
  if (minimum === undefined || optimal === undefined || optimal.min >= minimum) return;
  push(
    'soil-temp-order',
    'sowing.soil_temp_germination_optimal_c',
    `The optimum band starts at ${String(optimal.min)} C, below the stated minimum of ${String(minimum)} C.`,
  );
}

function checkMaximumAboveOptimum(crop: CropRecord, push: Push): void {
  const { soil_temp_germination_max_c: maximum, soil_temp_germination_optimal_c: optimal } =
    crop.sowing;
  if (maximum === undefined || optimal === undefined || maximum >= optimal.max) return;
  push(
    'soil-temp-order',
    'sowing.soil_temp_germination_max_c',
    `The germination maximum of ${String(maximum)} C is below the top of the optimum band, ${String(optimal.max)} C.`,
  );
}

function checkSpacingPath(crop: CropRecord, push: Push): void {
  const { sow_spacing_cm: sown, spacing_in_row_cm: standing } = crop.sowing;
  if (sown === undefined) return;

  if (!crop.sowing.propagation_methods.includes('direct_sow')) {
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

function checkRowSpacingWidth(crop: CropRecord, push: Push): void {
  const { row_spacing_cm: row, spacing_in_row_cm: standing } = crop.sowing;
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
  checkPlantStockPath,
  checkPlantingOutRoute,
  checkPropagationCompleteness,
  checkRowSpacingWidth,
  checkSoilTempOrder,
  checkSpacingPath,
  checkSuccessionPath,
};
