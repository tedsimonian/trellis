import { CARD_BODY_MAX_CHARS, type CropCategory } from '@trellis/domain';
import { type TemplateDraft, type TaskTechnique } from './task-template.js';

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

export const DIG_HARVEST_TEMPLATE = 'harvest.dig';

export const CUT_WHOLE_HARVEST_TEMPLATE = 'harvest.cut_whole';

export const WHOLE_PLANT_HARVEST_TEMPLATES: ReadonlySet<string> = new Set([
  LIFT_WHOLE_HARVEST_TEMPLATE,
  CUT_WHOLE_HARVEST_TEMPLATE,
  DIG_HARVEST_TEMPLATE,
]);

export const HARVEST_ROUND_TEMPLATE = 'harvest.round';

const ROUND_BODY_BEFORE_NAMES = "Take what's ready from the ";

const ROUND_BODY_AFTER_NAMES = '. Leave the rest to keep growing.';

export const HARVEST_BODY_NAMES_MAX_CHARS =
  CARD_BODY_MAX_CHARS - ROUND_BODY_BEFORE_NAMES.length - ROUND_BODY_AFTER_NAMES.length;

const HARVEST = { family: 'harvest', work_group: 'harvest', safety_critical: false } as const;

const ONE_CROP_HARVEST = {
  ...HARVEST,
  required_slots: ['plant_name', 'container_label', 'ripeness_cue', 'ripeness_detail'],
  card_body: '{ripeness_cue}',
} as const;

const WHAT_TO_LOOK_FOR = [
  'What to look for in the {plant_name} in {container_label}:',
  '{ripeness_detail}',
];

const LEAVE_THE_REST = "Take what's ready and leave the rest to keep growing.";

const FROM_THE_CONTAINER = 'From {container_label}.';

const PICKED_TO_THE_CUES = 'What you picked matches the cues above.';

const CUT_TO_THE_CUES = 'What you cut matches the cues above.';

export const HARVEST_TEMPLATES = [
  {
    id: 'harvest.pick',
    ...ONE_CROP_HARVEST,
    headline: 'Harvest the {plant_name}',
    instructions: [...WHAT_TO_LOOK_FOR, LEAVE_THE_REST].join('\n'),
    diary: { headline: 'Picked the {plant_name}', note: FROM_THE_CONTAINER },
    success_criterion: PICKED_TO_THE_CUES,
    technique: JUDGING_RIPENESS,
  },
  {
    id: 'harvest.lift',
    ...ONE_CROP_HARVEST,
    headline: 'Lift the {plant_name}',
    instructions: [
      ...WHAT_TO_LOOK_FOR,
      "Lift all of them once they're ready. They won't grow back.",
    ].join('\n'),
    diary: { headline: 'Lifted the {plant_name}', note: FROM_THE_CONTAINER },
    success_criterion: 'What you lifted matches the cues above.',
  },
  {
    id: 'harvest.dig',
    ...ONE_CROP_HARVEST,
    headline: 'Dig the {plant_name}',
    instructions: [
      ...WHAT_TO_LOOK_FOR,
      'Loosen the soil beside the plant and lift the crop out. Dig all of them once they are ready.',
    ].join('\n'),
    diary: { headline: 'Dug the {plant_name}', note: FROM_THE_CONTAINER },
    success_criterion: 'What you dug matches the cues above.',
  },
  {
    id: 'harvest.cut_whole',
    ...ONE_CROP_HARVEST,
    headline: 'Cut the {plant_name}',
    instructions: [...WHAT_TO_LOOK_FOR, "Cut all of them once they're ready."].join('\n'),
    diary: { headline: 'Cut the {plant_name}', note: FROM_THE_CONTAINER },
    success_criterion: CUT_TO_THE_CUES,
  },
  {
    id: 'harvest.cut',
    ...ONE_CROP_HARVEST,
    headline: 'Cut the {plant_name}',
    instructions: [...WHAT_TO_LOOK_FOR, "Cut what's ready and leave anything still in bud."].join(
      '\n',
    ),
    diary: { headline: 'Cut the {plant_name}', note: FROM_THE_CONTAINER },
    success_criterion: CUT_TO_THE_CUES,
  },
  {
    id: 'harvest.round',
    ...HARVEST,
    required_slots: ['plant_names', 'plant_names_body', 'planting_ids', 'ripeness_details'],
    headline: 'Harvest the {plant_names}',
    card_body: `${ROUND_BODY_BEFORE_NAMES}{plant_names_body}${ROUND_BODY_AFTER_NAMES}`,
    instructions: ['What to look for:', '{ripeness_details}', LEAVE_THE_REST].join('\n'),
    diary: { headline: 'Harvested the {plant_names}', note: 'What was ready.' },
    success_criterion: PICKED_TO_THE_CUES,
    technique: JUDGING_RIPENESS,
  },
] as const satisfies readonly TemplateDraft[];
