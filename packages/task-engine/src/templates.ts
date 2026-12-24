import { movesThePlant, type TaskFamily } from '@trellis/domain';

import {
  ACQUIRE_TEMPLATES,
  BUY_TODAY_TEMPLATES,
  LAST_DAY_TEMPLATES,
  RETIRED_LAST_DAY_TEMPLATES,
} from './templates/acquire.js';
import { END_OF_LIFE_TEMPLATES } from './templates/end-of-life.js';
import { FROST_PROTECT_TEMPLATES } from './templates/frost-protect.js';
import { GRAFT_TEMPLATES } from './templates/graft.js';
import { GREENHOUSE_CONDITION_TEMPLATES } from './templates/greenhouse-condition.js';
import { GREENHOUSE_VENT_TEMPLATES } from './templates/greenhouse-vent.js';
import { HARDEN_OFF_TEMPLATES } from './templates/harden-off.js';
import { HARVEST_TEMPLATES } from './templates/harvest.js';
import { HEAT_PROTECT_TEMPLATES } from './templates/heat-protect.js';
import { OBSERVE_CONFIRM_TEMPLATES } from './templates/observe-confirm.js';
import { PINCH_TEMPLATES } from './templates/pinch.js';
import { POLLINATE_TEMPLATES } from './templates/pollinate.js';
import { POT_ON_TEMPLATES } from './templates/pot-on.js';
import { SOW_DIRECT_TEMPLATES } from './templates/sow-direct.js';
import { SOW_INDOOR_TEMPLATES } from './templates/sow-indoor.js';
import { SOW_SUCCESSION_TEMPLATES } from './templates/sow-succession.js';
import { SUPPORT_TEMPLATES } from './templates/support.js';
import type {
  DiaryPair,
  IdentifiedTemplate,
  TaskTechnique,
  TaskTemplate,
  TemplateDraft,
  WorkGroup,
} from './templates/task-template.js';
import { THIN_TEMPLATES } from './templates/thin.js';
import { TRANSPLANT_TEMPLATES } from './templates/transplant.js';
import { COVERED_WATERING_TEMPLATES, WATER_TEMPLATES } from './templates/water.js';

export type {
  DiaryPair,
  MeasurementSlot,
  TaskTechnique,
  TaskTemplate,
  WorkGroup,
} from './templates/task-template.js';
export { lastDayTemplateOf } from './templates/acquire.js';
export {
  CUT_WHOLE_HARVEST_TEMPLATE,
  DEFAULT_HARVEST_TEMPLATE,
  DIG_HARVEST_TEMPLATE,
  HARVEST_BODY_NAMES_MAX_CHARS,
  HARVEST_ROUND_TEMPLATE,
  HARVEST_TEMPLATE_BY_CATEGORY,
  LIFT_WHOLE_HARVEST_TEMPLATE,
  WHOLE_PLANT_HARVEST_TEMPLATES,
} from './templates/harvest.js';
export { HEAT_TEMPLATE_BY_RESPONSE, heatReliefSteps } from './templates/heat-protect.js';

const AUTHORED_TEMPLATES = [
  ...SOW_DIRECT_TEMPLATES,
  ...SOW_INDOOR_TEMPLATES,
  ...SOW_SUCCESSION_TEMPLATES,
  ...HARDEN_OFF_TEMPLATES,
  ...TRANSPLANT_TEMPLATES,
  ...WATER_TEMPLATES,
  ...THIN_TEMPLATES,
  ...POT_ON_TEMPLATES,
  ...SUPPORT_TEMPLATES,
  ...PINCH_TEMPLATES,
  ...POLLINATE_TEMPLATES,
  ...FROST_PROTECT_TEMPLATES,
  ...HEAT_PROTECT_TEMPLATES,
  ...GREENHOUSE_CONDITION_TEMPLATES,
  ...GREENHOUSE_VENT_TEMPLATES,
  ...GRAFT_TEMPLATES,
  ...ACQUIRE_TEMPLATES,
  ...HARVEST_TEMPLATES,
  ...OBSERVE_CONFIRM_TEMPLATES,
  ...END_OF_LIFE_TEMPLATES,
] as const satisfies readonly TemplateDraft[];

const TEMPLATE_DRAFTS = [
  ...AUTHORED_TEMPLATES,
  ...COVERED_WATERING_TEMPLATES,
  ...LAST_DAY_TEMPLATES,
  ...BUY_TODAY_TEMPLATES,
  ...RETIRED_LAST_DAY_TEMPLATES,
] as const satisfies readonly TemplateDraft[];

export type TemplateId = (typeof TEMPLATE_DRAFTS)[number]['id'];

function withEmptySlots<Id extends string>(
  draft: IdentifiedTemplate<Id>,
): TaskTemplate & { readonly id: Id } {
  return { measurement_slots: {}, clause_slots: [], fallback_clauses: {}, ...draft };
}

export const TEMPLATES = TEMPLATE_DRAFTS.map(withEmptySlots);

export const TEMPLATES_BY_ID: ReadonlyMap<string, TaskTemplate> = new Map(
  TEMPLATES.map((template) => [template.id, template]),
);

const TEMPLATE_IDS: ReadonlySet<string> = new Set(TEMPLATES.map((template) => template.id));

export function isTemplateId(value: string): value is TemplateId {
  return TEMPLATE_IDS.has(value);
}

export function templateIdOf(row: { readonly template_id: string }): TemplateId {
  if (!isTemplateId(row.template_id)) {
    throw new Error(`Template ${row.template_id} is not in the catalogue.`);
  }
  return row.template_id;
}

export function familyOf(templateId: TemplateId): TaskFamily {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return template.family;
}

export function workGroupOf(templateId: TemplateId): WorkGroup {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return template.work_group;
}

export function techniqueFor(templateId: TemplateId): TaskTechnique | null {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return template.technique ?? null;
}

export function diaryPairOf(template: TaskTemplate): DiaryPair | null {
  return template.diary ?? null;
}

function familyOfTemplate(templateId: string): TaskFamily | null {
  return TEMPLATES_BY_ID.get(templateId)?.family ?? null;
}

export function jobMovesThePlant(templateId: string): boolean {
  const family = familyOfTemplate(templateId);
  return family !== null && movesThePlant(family);
}
