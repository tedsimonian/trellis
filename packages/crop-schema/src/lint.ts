import { lintBounds } from './lint/bounds.js';
import { checkCrossSetRecord, checkFamilySpread, emptyRegistry } from './lint/cross-set.js';
import { collectEnumUsage, lintEnumCoverage } from './lint/enum-coverage.js';
import type { LintIssue } from './lint/lint-issue.js';
import {
  checkContainers,
  checkHeatAboveGermination,
  checkHeatNightBand,
  checkIndoorLightPath,
  checkLifecyclePerennial,
  checkMediumCoherence,
  checkSunBandAgreement,
  checkWaterConsistencyFaults,
} from './lint/record-rules/growing-conditions.js';
import {
  checkAppearance,
  checkCommonNameCase,
  checkFlowerSexPath,
  checkFlowerSexes,
  checkMeasurementPlaceholders,
  checkPollinationPath,
  checkRegionalNames,
  checkTrainingPath,
} from './lint/record-rules/names-and-looks.js';
import type { Push, RecordRule } from './lint/record-rules/record-rule.js';
import {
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
} from './lint/record-rules/sowing-and-routes.js';
import {
  checkDurationBeforeObservation,
  checkGreenhouse,
  checkHeatStages,
  checkObservationPrompts,
  checkStageDurationSum,
  checkStageFrostTolerance,
  checkStageSpine,
  checkSupportPath,
} from './lint/record-rules/stages.js';
import type { CropRecord } from './schema.js';

export { findProseThatWillNotRender, type ProseRenderFailure } from './lint/prose.js';
export type { LintIssue };

const RECORD_RULES: readonly RecordRule[] = [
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
  checkPlantStockPath,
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

function lintRecordConsistency(crop: CropRecord): LintIssue[] {
  const issues: LintIssue[] = [];
  const push: Push = (rule, path, message) => {
    issues.push({ rule, crop: crop.slug, path, message });
  };
  for (const rule of RECORD_RULES) rule(crop, push);
  return issues;
}

export function lintCropSet(records: readonly CropRecord[]): LintIssue[] {
  const issues: LintIssue[] = [];
  const usage = new Map<string, Set<string>>();
  const registry = emptyRegistry();

  for (const crop of records) {
    issues.push(...lintBounds(crop));
    issues.push(...lintRecordConsistency(crop));
    collectEnumUsage(crop, usage);
    issues.push(...checkCrossSetRecord(crop, registry));
  }

  issues.push(...checkFamilySpread(registry));
  issues.push(...lintEnumCoverage(usage));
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
