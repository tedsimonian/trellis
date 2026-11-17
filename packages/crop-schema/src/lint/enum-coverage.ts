import { ENUM_DEFINITIONS } from '@trellis/domain';
import type { CropRecord, ProvenanceGroup } from '../schema.js';
import { citedGroups } from './cited-groups.js';
import type { LintIssue } from './lint-issue.js';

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

function collectGroupProvenance(group: ProvenanceGroup, use: Use): void {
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

export function collectEnumUsage(record: CropRecord, usage: Map<string, Set<string>>): void {
  const use: Use = (enumName, value) => {
    const values = usage.get(enumName) ?? new Set<string>();
    values.add(String(value));
    usage.set(enumName, values);
  };

  collectTopLevelEnums(record, use);
  collectCollectionEnums(record, use);
  collectProvenanceEnums(record, use);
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
