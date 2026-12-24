import { type DiaryPair, type TemplateDraft, type TaskTechnique } from './task-template.js';
import { WEATHER_CLAUSE, weatherClauseOr } from './weather-clause.js';
import { CENTIMETRES, MILLIMETRES } from './measurement-slots.js';
import { UNHEATED_GREENHOUSE_EXTENSION_DAYS } from '../frost/frost-anchor.js';
import { DAYS_PER_WEEK } from '@trellis/domain';

const UNHEATED_GLASS_EXTENSION_WEEKS = UNHEATED_GREENHOUSE_EXTENSION_DAYS / DAYS_PER_WEEK;

const UNHEATED_GLASS_EXPLANATION = `An unheated greenhouse loses most of its heat to a clear sky overnight, so its frosts end only about ${UNHEATED_GLASS_EXTENSION_WEEKS} weeks sooner than an open bed's. That's why this comes about ${UNHEATED_GLASS_EXTENSION_WEEKS} weeks earlier than it would in an open bed.`;

const TRANSPLANTING: TaskTechnique = {
  question: 'How do I transplant one?',
  hide: 'Hide how to transplant one',
  method: [
    'Water the plant in its pot an hour beforehand, then tip the pot over and let the root ball slide out instead of pulling the plant up by its stem.',
    'Set it in the hole as deep as it was growing before. Press the soil back around it, then water it well right away so the soil settles against the roots.',
  ].join(' '),
};

const LIGHT_FROST_CLAUSE = 'It can take a light frost now.';

const PLANT_OUT_BED_STEPS = [
  'Dig a hole a little wider than the pot and set the plant in as deep as it was growing before.',
  'Space the plants about {spacing} apart.',
  'Firm the soil around each one and water it well.',
];

const PLANT_OUT_PLANTER_STEPS = [
  'Fill {container_label} with potting mix and set {plants_per_container} {plants_per_container:plant|plants} in it, as deep as {plants_per_container:it was|they were} growing before.',
  'Firm the mix around the roots.',
  'Water until water runs from the bottom.',
];

const PLANT_OUT = {
  family: 'transplant',
  work_group: 'transplant.plant_out',
  headline: 'Transplant the {plant_name}',
  success_criterion: 'The plants stand up again within a day or two.',
  safety_critical: false,
} as const;

const INTO_A_BED = {
  ...PLANT_OUT,
  required_slots: ['plant_name', 'container_label', 'spacing'],
  measurement_slots: { spacing: CENTIMETRES },
  card_body:
    'Plant the {plant_name} in {container_label}, {spacing} apart and as deep as before. Then water well.',
} as const;

const INTO_A_PLANTER = {
  ...PLANT_OUT,
  required_slots: ['plant_name', 'container_label', 'plants_per_container'],
  card_body:
    'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before. Then water {plants_per_container:it|them} well.',
} as const;

const TRANSPLANTED = 'Transplanted the {plant_name}';

const BED_DIARY: DiaryPair = {
  headline: TRANSPLANTED,
  note: 'Into {container_label}, about {spacing} apart and as deep as they were growing before.',
};

const GREENHOUSE_BED_DIARY: DiaryPair = {
  headline: TRANSPLANTED,
  note: 'Into {container_label} in the greenhouse, about {spacing} apart and as deep as they were growing before.',
};

const PLANTER_DIARY: DiaryPair = {
  headline: TRANSPLANTED,
  note: 'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before.',
};

const NO_FROST_INDOORS =
  "They're big enough to move to their spot now. Indoors there's no frost to wait for.";

const NO_FROST_IN_A_HEATED_GREENHOUSE =
  "They're big enough to move to their spot now. Your greenhouse is heated, so there's no frost to wait for.";

const UNDER_COVER_PLANTER_STEPS = [
  'Fill {container_label} with potting mix and set {plants_per_container} {plants_per_container:plant|plants} in it, as deep as {plants_per_container:it was|they were} growing before.',
  'Firm the mix around each one and water it well.',
];

const FROSTS_HAVE_FINISHED = 'The frosts have finished, so these can go in now.';

const PLANT_STOCK_STEPS = [
  'Plant the {planting_piece} about {plant_depth} deep in {container_label}.',
  'Space them about {spacing} apart.',
  'Firm the soil over them and water well.',
];

const PLANT_STOCK_PLANTER_STEPS = [
  'Fill {container_label} with potting mix.',
  'Plant {plants_per_container} {planting_piece} about {plant_depth} deep.',
  'Firm the mix and water until it runs from the bottom.',
];

export const TRANSPLANT_TEMPLATES = [
  {
    id: 'transplant.plant_stock',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'planting_piece', 'container_label', 'plant_depth', 'spacing'],
    measurement_slots: { plant_depth: MILLIMETRES, spacing: CENTIMETRES },
    headline: 'Plant the {plant_name} {planting_piece}',
    card_body:
      'Plant the {planting_piece} in {container_label}, about {plant_depth} deep and {spacing} apart.',
    instructions: PLANT_STOCK_STEPS.join('\n'),
    diary: {
      headline: 'Planted the {plant_name}',
      note: 'Into {container_label}, about {plant_depth} deep.',
    },
    success_criterion: 'The {planting_piece} are in the ground at the stated depth.',
    safety_critical: false,
  },
  {
    id: 'transplant.plant_stock_planter',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: [
      'plant_name',
      'planting_piece',
      'container_label',
      'plant_depth',
      'plants_per_container',
    ],
    measurement_slots: { plant_depth: MILLIMETRES },
    headline: 'Plant the {plant_name} {planting_piece}',
    card_body:
      'Plant {plants_per_container} {planting_piece} in {container_label}, about {plant_depth} deep.',
    instructions: PLANT_STOCK_PLANTER_STEPS.join('\n'),
    diary: {
      headline: 'Planted the {plant_name}',
      note: 'Into {container_label}, about {plant_depth} deep.',
    },
    success_criterion: 'The {planting_piece} are in the planter at the stated depth.',
    safety_critical: false,
  },
  {
    id: 'transplant.plant_out',
    ...INTO_A_BED,
    instructions: PLANT_OUT_BED_STEPS.join('\n'),
    diary: BED_DIARY,
    technique: TRANSPLANTING,
  },
  {
    id: 'transplant.plant_out_planter',
    ...INTO_A_PLANTER,
    instructions: PLANT_OUT_PLANTER_STEPS.join('\n'),
    diary: PLANTER_DIARY,
    technique: TRANSPLANTING,
  },
  {
    id: 'transplant.plant_out_light_frost',
    ...INTO_A_BED,
    instructions: [WEATHER_CLAUSE, ...PLANT_OUT_BED_STEPS].join('\n'),
    diary: BED_DIARY,
    technique: TRANSPLANTING,
    ...weatherClauseOr(LIGHT_FROST_CLAUSE),
  },
  {
    id: 'transplant.plant_out_light_frost_planter',
    ...INTO_A_PLANTER,
    instructions: [WEATHER_CLAUSE, ...PLANT_OUT_PLANTER_STEPS].join('\n'),
    diary: PLANTER_DIARY,
    technique: TRANSPLANTING,
    ...weatherClauseOr(LIGHT_FROST_CLAUSE),
  },
  {
    id: 'transplant.plant_out_greenhouse_planter',
    ...INTO_A_PLANTER,
    instructions: [WEATHER_CLAUSE, UNHEATED_GLASS_EXPLANATION, ...PLANT_OUT_PLANTER_STEPS].join(
      '\n',
    ),
    diary: PLANTER_DIARY,
    technique: TRANSPLANTING,
    ...weatherClauseOr(FROSTS_HAVE_FINISHED),
  },
  {
    id: 'transplant.plant_out_greenhouse',
    ...INTO_A_BED,
    instructions: [WEATHER_CLAUSE, UNHEATED_GLASS_EXPLANATION, ...PLANT_OUT_BED_STEPS].join('\n'),
    diary: GREENHOUSE_BED_DIARY,
    technique: TRANSPLANTING,
    ...weatherClauseOr(FROSTS_HAVE_FINISHED),
  },
  {
    id: 'transplant.indoors',
    ...INTO_A_BED,
    instructions: [
      NO_FROST_INDOORS,
      'Make a hole in the potting mix a little wider than the root ball, and set each plant in as deep as it was growing before.',
      'Space the plants about {spacing} apart.',
      'Firm the mix around each one and water it well.',
    ].join('\n'),
    diary: BED_DIARY,
  },
  {
    id: 'transplant.indoors_planter',
    ...INTO_A_PLANTER,
    instructions: [NO_FROST_INDOORS, ...UNDER_COVER_PLANTER_STEPS].join('\n'),
    diary: PLANTER_DIARY,
  },
  {
    id: 'transplant.heated_greenhouse',
    ...INTO_A_BED,
    instructions: [
      NO_FROST_IN_A_HEATED_GREENHOUSE,
      'Make a hole a little wider than the root ball, and set each plant in as deep as it was growing before.',
      'Space the plants about {spacing} apart.',
      'Firm the soil around each one and water it well.',
    ].join('\n'),
    diary: GREENHOUSE_BED_DIARY,
  },
  {
    id: 'transplant.heated_greenhouse_planter',
    ...INTO_A_PLANTER,
    instructions: [NO_FROST_IN_A_HEATED_GREENHOUSE, ...UNDER_COVER_PLANTER_STEPS].join('\n'),
    diary: {
      headline: TRANSPLANTED,
      note: 'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label} in the greenhouse, as deep as {plants_per_container:it was|they were} growing before.',
    },
  },
] as const satisfies readonly TemplateDraft[];
