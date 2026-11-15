import { CARD_BODY_MAX_CHARS, type CropCategory } from '@trellis/domain';
import { type TaskTemplate, type TaskTechnique } from './task-template.js';

const JUDGING_RIPENESS: TaskTechnique = {
  question: 'How do I pick one?',
  hide: 'Hide how to pick one',
  method: [
    "Hold the stem steady and lift or twist the fruit away from it, so you don't pull the plant about.",
    "Anything that doesn't come away easily isn't ready yet.",
    "Pick while it's still cool in the morning. Take what's ready, but don't clear the plant.",
  ].join(' '),
};

type HarvestTemplateId = (typeof HARVEST_TEMPLATES)[number]['id'];

export const HARVEST_TEMPLATE_BY_CATEGORY: Partial<
  Readonly<Record<CropCategory, HarvestTemplateId>>
> = {
  flowering_annual: 'harvest.cut',
};

export const DEFAULT_HARVEST_TEMPLATE = 'harvest.pick';

export const LIFT_WHOLE_HARVEST_TEMPLATE = 'harvest.lift';

export const CUT_WHOLE_HARVEST_TEMPLATE = 'harvest.cut_whole';

export const WHOLE_PLANT_HARVEST_TEMPLATES: ReadonlySet<string> = new Set([
  LIFT_WHOLE_HARVEST_TEMPLATE,
  CUT_WHOLE_HARVEST_TEMPLATE,
]);

export const HARVEST_ROUND_TEMPLATE = 'harvest.round';

const ROUND_BODY_BEFORE_NAMES = "Take what's ready from the ";

const ROUND_BODY_AFTER_NAMES = '. Leave the rest to keep growing.';

export const HARVEST_BODY_NAMES_MAX_CHARS =
  CARD_BODY_MAX_CHARS - ROUND_BODY_BEFORE_NAMES.length - ROUND_BODY_AFTER_NAMES.length;

export const HARVEST_TEMPLATES = [
  {
    id: 'harvest.pick',
    family: 'harvest',
    work_group: 'harvest',
    required_slots: ['plant_name', 'container_label', 'ripeness_cue', 'ripeness_detail'],
    measurement_slots: {},
    headline: 'Harvest the {plant_name}',
    card_body: '{ripeness_cue}',
    instructions: [
      'What to look for in the {plant_name} in {container_label}:',
      '{ripeness_detail}',
      "Take what's ready and leave the rest to keep growing.",
    ].join('\n'),
    diary: {
      headline: 'Picked the {plant_name}',
      note: 'From {container_label}.',
    },
    success_criterion: 'What you picked matches the cues above.',
    technique: JUDGING_RIPENESS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'harvest.lift',
    family: 'harvest',
    work_group: 'harvest',
    required_slots: ['plant_name', 'container_label', 'ripeness_cue', 'ripeness_detail'],
    measurement_slots: {},
    headline: 'Lift the {plant_name}',
    card_body: '{ripeness_cue}',
    instructions: [
      'What to look for in the {plant_name} in {container_label}:',
      '{ripeness_detail}',
      "Lift all of them once they're ready. They won't grow back.",
    ].join('\n'),
    diary: {
      headline: 'Lifted the {plant_name}',
      note: 'From {container_label}.',
    },
    success_criterion: 'What you lifted matches the cues above.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'harvest.cut_whole',
    family: 'harvest',
    work_group: 'harvest',
    required_slots: ['plant_name', 'container_label', 'ripeness_cue', 'ripeness_detail'],
    measurement_slots: {},
    headline: 'Cut the {plant_name}',
    card_body: '{ripeness_cue}',
    instructions: [
      'What to look for in the {plant_name} in {container_label}:',
      '{ripeness_detail}',
      "Cut all of them once they're ready.",
    ].join('\n'),
    diary: {
      headline: 'Cut the {plant_name}',
      note: 'From {container_label}.',
    },
    success_criterion: 'What you cut matches the cues above.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'harvest.cut',
    family: 'harvest',
    work_group: 'harvest',
    required_slots: ['plant_name', 'container_label', 'ripeness_cue', 'ripeness_detail'],
    measurement_slots: {},
    headline: 'Cut the {plant_name}',
    card_body: '{ripeness_cue}',
    instructions: [
      'What to look for in the {plant_name} in {container_label}:',
      '{ripeness_detail}',
      "Cut what's ready and leave anything still in bud.",
    ].join('\n'),
    diary: {
      headline: 'Cut the {plant_name}',
      note: 'From {container_label}.',
    },
    success_criterion: 'What you cut matches the cues above.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'harvest.round',
    family: 'harvest',
    work_group: 'harvest',
    required_slots: ['plant_names', 'plant_names_body', 'planting_ids', 'ripeness_details'],
    measurement_slots: {},
    headline: 'Harvest the {plant_names}',
    card_body: `${ROUND_BODY_BEFORE_NAMES}{plant_names_body}${ROUND_BODY_AFTER_NAMES}`,
    instructions: [
      'What to look for:',
      '{ripeness_details}',
      "Take what's ready and leave the rest to keep growing.",
    ].join('\n'),
    diary: {
      headline: 'Harvested the {plant_names}',
      note: 'What was ready.',
    },
    success_criterion: 'What you picked matches the cues above.',
    technique: JUDGING_RIPENESS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
