import { ENUM_DEFINITIONS } from '@trellis/domain';
import type { CropRecord, ProvenanceGroup } from '../schema.js';
import { citedGroups } from './cited-groups.js';
import type { LintIssue } from './lint-issue.js';

type Use = (enumName: string, value: string | number) => void;

function collectTopLevelEnums(crop: CropRecord, use: Use): void {
  use('crop_family', crop.crop_family);
  use('crop_category', crop.crop_category);
  use('lifecycle', crop.lifecycle);
  use('difficulty', crop.difficulty);
  for (const sex of crop.flower_sexes) use('flower_sex', sex);
  use('plant_archetype', crop.appearance.archetype);
  use('leaf_tone', crop.appearance.leaf);

  use('sun_requirement', crop.suitability.sun_requirement);
  use('frost_tolerance', crop.suitability.frost_tolerance);
  use('indoor_viable', crop.suitability.indoor_viable);
  use('daylength_sensitivity', crop.suitability.daylength_sensitivity);
  use('support_required', crop.suitability.support_required);
  for (const kind of crop.suitability.container_kinds) use('container_kind', kind);
  for (const medium of crop.medium.media) use('growing_medium', medium);

  for (const method of crop.sowing.propagation_methods) use('propagation_method', method);
  use('days_to_maturity_basis', crop.sowing.days_to_maturity_basis);
  use('succession_habit', crop.sowing.succession_habit);
  use('late_sowing_habit', crop.sowing.late_sowing_habit);
  use('water_need', crop.water.water_need);
  use('harvest_method', crop.harvest.harvest_method);

  if (crop.training !== null) {
    use('pinch_style', crop.training.pinch_style);
    const habit = crop.training.growth_habit;
    if (habit !== undefined) use('growth_habit', habit);
  }
}

function collectStageEnums(crop: CropRecord, use: Use): void {
  for (const stage of crop.stages) {
    use('stage_key', stage.stage_key);
    use('stage_entry_condition_kind', stage.entry_condition.kind);
    use('frost_tolerance', stage.frost_tolerance_at_stage);
    for (const action of stage.actions) use('stage_action', action);
    if (stage.entry_condition.kind === 'task_completed')
      use('task_family', stage.entry_condition.family);
  }
}

function collectHeatEnums(crop: CropRecord, use: Use): void {
  if (crop.heat === null) return;
  use('heat_stress_response', crop.heat.response);
  for (const stage of crop.heat.stages_at_risk) use('stage_key', stage);
  for (const relief of crop.heat.relief) use('heat_relief', relief);
}

function collectCollectionEnums(crop: CropRecord, use: Use): void {
  collectStageEnums(crop, use);
  collectHeatEnums(crop, use);

  for (const target of crop.greenhouse.targets) {
    use('stage_key', target.stage_key);
    use('humidity_band', target.humidity_band);
    use('sun_requirement', target.light_requirement);
    use('confidence', target.confidence);
  }

  for (const problem of crop.problems) {
    use('problem_kind', problem.kind);
    use('problem_severity', problem.severity);
    for (const stage of problem.stages_affected) use('stage_key', stage);
  }

  for (const override of crop.regional_overrides) use('region_scope', override.scope);
}

function collectGroupProvenance(group: ProvenanceGroup, use: Use): void {
  use('confidence', group.confidence);
  for (const confidence of Object.values(group.field_confidence)) use('confidence', confidence);
  for (const source of group.sources) use('source_tier', source.tier);
  for (const conflict of group.conflicts) use('conflict_resolution', conflict.resolution);
}

function collectPartialProvenanceEnums(crop: CropRecord, use: Use): void {
  for (const source of crop.greenhouse.sources) use('source_tier', source.tier);
  for (const conflict of crop.greenhouse.conflicts) use('conflict_resolution', conflict.resolution);
  if (crop.perennial === null) return;
  use('confidence', crop.perennial.confidence);
  for (const source of crop.perennial.sources) use('source_tier', source.tier);
}

function collectProvenanceEnums(crop: CropRecord, use: Use): void {
  for (const group of citedGroups(crop)) collectGroupProvenance(group, use);
  collectPartialProvenanceEnums(crop, use);
}

export function collectEnumUsage(crop: CropRecord, usage: Map<string, Set<string>>): void {
  const use: Use = (enumName, value) => {
    const values = usage.get(enumName) ?? new Set<string>();
    values.add(String(value));
    usage.set(enumName, values);
  };

  collectTopLevelEnums(crop, use);
  collectCollectionEnums(crop, use);
  collectProvenanceEnums(crop, use);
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
        'The records use a value that is not declared. Add it under `values` in its file in data/enums, then run `pnpm generate`.',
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

export function lintEnumCoverage(usage: Map<string, Set<string>>): LintIssue[] {
  const issues: LintIssue[] = [];

  for (const [enumName, used] of usage) {
    issues.push(...checkUsedValues(enumName, used));
  }
  issues.push(...checkDeclaredValues(usage));

  return issues;
}
