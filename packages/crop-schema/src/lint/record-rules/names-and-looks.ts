import type { CropCategory, PlantArchetype, StageKey } from '@trellis/domain';
import { cropRecordSchema, type CropRecord } from '../../schema.js';
import { findUnrenderablePlaceholder, unrenderablePlaceholderMessage } from '../../unit-tokens.js';
import { walkProse } from '../prose.js';
import type { Push } from './record-rule.js';

// The opening flush on a cucurbit is male and drops, which reads as failure to a beginner.
const FLOWER_SEX_WORRY_STAGE: StageKey = 'flowering';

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

function checkMeasurementPlaceholders(record: CropRecord, push: Push): void {
  walkProse(cropRecordSchema, record, '', (text, path) => {
    const found = findUnrenderablePlaceholder(text);
    if (found === null) return;
    push('measurement-placeholder', path, unrenderablePlaceholderMessage(found));
  });
}

export {
  checkAppearance,
  checkCommonNameCase,
  checkFlowerSexPath,
  checkFlowerSexes,
  checkMeasurementPlaceholders,
  checkPollinationPath,
  checkRegionalNames,
  checkTrainingPath,
};
