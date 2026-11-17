import { type TemplateDraft, type MeasurementSlot } from './task-template.js';
import { MILLIMETRES } from './measurement-slots.js';
import { WEATHER_CLAUSE, weatherClauseOr } from './weather-clause.js';

const WATER_OVER_AREA: MeasurementSlot = { unit: 'mm', rendering: 'water_over_area' };

type LineSwap = readonly [from: string, to: string];

const RAIN_CLAUSE_SWAP: LineSwap = [`${WEATHER_CLAUSE}\n`, ''];

const COVERED_WATERING_SWAPS = {
  'water.outdoor.dry_spell': [RAIN_CLAUSE_SWAP],
  'water.outdoor.keep_it_even': [RAIN_CLAUSE_SWAP],
  'water.outdoor.planter_dry_spell': [
    RAIN_CLAUSE_SWAP,
    ['Check it again on the next dry day.', 'Check it again in a day or two.'],
  ],
  'water.outdoor.planter_keep_it_even': [RAIN_CLAUSE_SWAP],
} as const satisfies Readonly<Record<string, readonly LineSwap[]>>;

function swapLine(templateId: string, text: string, [from, to]: LineSwap): string {
  if (!text.includes(from)) {
    throw new Error(`Template ${templateId} no longer holds the line its covered copy replaces.`);
  }
  return text.replace(from, to);
}

function coveredWateringTemplate<const Template extends TemplateDraft>(
  template: Template,
  swaps: readonly LineSwap[],
): Omit<Template, 'id'> & { readonly id: `${Template['id']}.covered` } {
  return {
    ...template,
    id: `${template.id}.covered`,
    instructions: swaps.reduce(
      (text, swap) => swapLine(template.id, text, swap),
      template.instructions,
    ),
    clause_slots: [],
    fallback_clauses: {},
  };
}

const OUTDOOR_WATERING = {
  family: 'water.outdoor',
  work_group: 'water.outdoor',
  safety_critical: false,
} as const;

const INDOOR_WATERING = {
  family: 'water.indoor',
  work_group: 'water.indoor',
  safety_critical: false,
} as const;

const GREENHOUSE_WATERING = {
  family: 'water.greenhouse',
  work_group: 'water.greenhouse',
  safety_critical: false,
} as const;

const MEASURED_OVER_A_BED = { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA } as const;

const ONE_PLANT_IN_A_BED = [
  'plant_name',
  'container_label',
  'water_depth',
  'water_per_area',
] as const;

const MIXED_PLANTS_IN_A_BED = [
  'plant_names',
  'planting_ids',
  'container_label',
  'water_depth',
  'water_per_area',
] as const;

const ONE_OUTDOOR_PLANT = {
  ...OUTDOOR_WATERING,
  headline: 'Water the {plant_name}',
  ...weatherClauseOr("There isn't enough rain in the forecast for this plant."),
} as const;

const MIXED_BED = {
  headline: 'Water {plant_names}',
  measurement_slots: MEASURED_OVER_A_BED,
} as const;

const GIVE_THE_DEPTH = 'Give {container_label} about {water_depth} of water.';

const IN_A_BED = "In a bed, that's {water_per_area}.";

const SOIL_AT_THE_BASE = 'Water the soil at the base of the plants, not the leaves.';

const SOIL_AT_THE_BASE_IN_THE_MORNING =
  'Water the soil at the base of the plants. Do it in the morning so the leaves dry by night.';

const KEEP_IT_EVEN = 'Keep it even from here on.';

const SLOWLY_THROUGH_THE_PLANTER =
  'Water the potting mix slowly until water runs out of the bottom of the planter.';

const MIX_AT_THE_BASE = 'Water the mix at the base of the plants, not the leaves.';

const FEEL_THE_MIX_FIRST = 'Feel the mix first. If it still feels damp, wait a day and water then.';

const EACH_PLANTER = 'Water each planter that holds the {plant_names}.';

const SLOWLY_THROUGH_EACH_PLANTER =
  'Water the potting mix slowly until water runs out of the bottom of each one.';

const WATERED_THE_PLANT = 'Watered the {plant_name}';

const WATERED_THE_PLANT_IN_THE_GREENHOUSE = 'Watered the {plant_name} in the greenhouse';

const WATERED_MIXED_PLANTS = 'Watered {plant_names}';

const STEADY_WATERING_NOTE =
  'About {water_depth} over {container_label}. Steady watering helps prevent {fault_names}.';

const AT_THE_BASE_IN_THE_GREENHOUSE_NOTE =
  'About {water_depth} over {container_label}, at the base rather than the leaves.';

const UNTIL_IT_RAN_FROM_THE_PLANTER = 'Until water ran from the bottom of {container_label}.';

const MIX_DAMP_THROUGH = 'The mix is damp right through.';

const SOIL_DAMP_BELOW_THE_SURFACE = 'The soil is damp well below the surface.';

const SOIL_DAMP_THROUGH = 'The soil is damp right through.';

const SOIL_EVENLY_DAMP = 'The soil stays evenly damp between waterings.';

const ONE_INDOOR_PLANT = {
  ...INDOOR_WATERING,
  required_slots: ['plant_name'],
  headline: 'Water the {plant_name}',
  success_criterion: MIX_DAMP_THROUGH,
} as const;

const INDOOR_TRAYS = {
  ...INDOOR_WATERING,
  required_slots: ['plant_names', 'planting_ids'],
  headline: 'Water the {plant_names} indoors',
  card_body:
    'Water the potting mix until water runs from the bottom of each pot or tray, then tip out what collects in the saucers.',
  diary: {
    headline: 'Watered the {plant_names}',
    note: 'Until water ran from the bottom of each pot or tray.',
  },
  success_criterion: MIX_DAMP_THROUGH,
} as const;

const PLANTER_ROUND = {
  card_body: 'Water the {plant_names} planters until water runs from the bottom.',
  diary: {
    headline: 'Watered your planters',
    note: 'Until water ran from the bottom of each one: the {plant_names}.',
  },
  success_criterion: MIX_DAMP_THROUGH,
} as const;

const PLANTER_ROUND_UNDER_COVER = {
  ...PLANTER_ROUND,
  required_slots: ['plant_names', 'planting_ids'],
  headline: 'Water your planters',
} as const;

const PLANTER_ROUND_HEADED_BY_NAMES = {
  ...PLANTER_ROUND,
  required_slots: ['plant_names', 'headline_names', 'planting_ids'],
  headline: 'Water the {headline_names}',
} as const;

export const WATER_TEMPLATES = [
  {
    id: 'water.outdoor.dry_spell',
    ...ONE_OUTDOOR_PLANT,
    required_slots: ONE_PLANT_IN_A_BED,
    measurement_slots: MEASURED_OVER_A_BED,
    card_body: `${GIVE_THE_DEPTH} ${SOIL_AT_THE_BASE}`,
    instructions: [WEATHER_CLAUSE, GIVE_THE_DEPTH, IN_A_BED, SOIL_AT_THE_BASE].join('\n'),
    diary: {
      headline: WATERED_THE_PLANT,
      note: 'About {water_depth} over {container_label}, at the base of the plants rather than over the leaves.',
    },
    success_criterion: SOIL_DAMP_BELOW_THE_SURFACE,
  },
  {
    id: 'water.outdoor.keep_it_even',
    ...ONE_OUTDOOR_PLANT,
    required_slots: [...ONE_PLANT_IN_A_BED, 'fault_names'],
    measurement_slots: MEASURED_OVER_A_BED,
    card_body: GIVE_THE_DEPTH,
    instructions: [WEATHER_CLAUSE, GIVE_THE_DEPTH, IN_A_BED, SOIL_AT_THE_BASE, KEEP_IT_EVEN].join(
      '\n',
    ),
    diary: { headline: WATERED_THE_PLANT, note: STEADY_WATERING_NOTE },
    success_criterion: SOIL_EVENLY_DAMP,
  },
  {
    id: 'water.outdoor.planter_dry_spell',
    ...ONE_OUTDOOR_PLANT,
    required_slots: ['plant_name', 'container_label'],
    card_body: 'Slowly, until water runs from the bottom of {container_label}.',
    instructions: [
      WEATHER_CLAUSE,
      SLOWLY_THROUGH_THE_PLANTER,
      MIX_AT_THE_BASE,
      'Check it again on the next dry day.',
    ].join('\n'),
    diary: { headline: WATERED_THE_PLANT, note: UNTIL_IT_RAN_FROM_THE_PLANTER },
    success_criterion: MIX_DAMP_THROUGH,
  },
  {
    id: 'water.outdoor.planter_keep_it_even',
    ...ONE_OUTDOOR_PLANT,
    required_slots: ['plant_name', 'container_label', 'fault_names'],
    card_body: 'Water {container_label} until it drains.',
    instructions: [WEATHER_CLAUSE, SLOWLY_THROUGH_THE_PLANTER, MIX_AT_THE_BASE, KEEP_IT_EVEN].join(
      '\n',
    ),
    diary: {
      headline: WATERED_THE_PLANT,
      note: 'Until water ran from the bottom of {container_label}. Steady watering helps prevent {fault_names}.',
    },
    success_criterion: 'The mix stays evenly damp between waterings.',
  },
  {
    id: 'water.indoor.until_it_drains',
    ...ONE_INDOOR_PLANT,
    card_body:
      'Water slowly until water runs from the bottom of the pot or tray, then tip out what collects in the saucer.',
    instructions: [
      'Water the potting mix at the base of the {plant_name} until water runs out of the drainage holes.',
      "Empty the saucer after a few minutes so the roots don't sit in water.",
      FEEL_THE_MIX_FIRST,
    ].join('\n'),
    diary: {
      headline: WATERED_THE_PLANT,
      note: 'Until water ran from the bottom of its pot or tray.',
    },
  },
  {
    id: 'water.indoor.until_it_drains_before_shoots',
    ...ONE_INDOOR_PLANT,
    card_body:
      'Water the potting mix until water runs from the bottom of the pot or tray, then tip out what collects in the saucer.',
    instructions: [
      'Water the potting mix gently until water runs out of the drainage holes.',
      "Empty the saucer after a few minutes so the seeds don't sit in water.",
      FEEL_THE_MIX_FIRST,
    ].join('\n'),
    diary: {
      headline: WATERED_THE_PLANT,
      note: 'Until water ran from the bottom of the pot or tray.',
    },
  },
  {
    id: 'water.indoor.trays',
    ...INDOOR_TRAYS,
    instructions: [
      'Water the potting mix in each pot or tray that holds the {plant_names} until water runs out of the drainage holes.',
      "Empty the saucers after a few minutes so the roots don't sit in water.",
      FEEL_THE_MIX_FIRST,
    ].join('\n'),
  },
  {
    id: 'water.indoor.trays_before_shoots',
    ...INDOOR_TRAYS,
    instructions: [
      'Gently water the potting mix in each pot or tray that holds the {plant_names} until water runs out of the drainage holes.',
      "Empty the saucers after a few minutes so the seeds don't sit in water.",
      FEEL_THE_MIX_FIRST,
    ].join('\n'),
  },
  {
    id: 'water.greenhouse.under_cover',
    ...GREENHOUSE_WATERING,
    required_slots: ONE_PLANT_IN_A_BED,
    measurement_slots: MEASURED_OVER_A_BED,
    headline: 'Water the {plant_name} in the greenhouse',
    card_body: GIVE_THE_DEPTH,
    instructions: [GIVE_THE_DEPTH, IN_A_BED, SOIL_AT_THE_BASE_IN_THE_MORNING].join('\n'),
    diary: {
      headline: WATERED_THE_PLANT_IN_THE_GREENHOUSE,
      note: AT_THE_BASE_IN_THE_GREENHOUSE_NOTE,
    },
    success_criterion: SOIL_DAMP_THROUGH,
  },
  {
    id: 'water.greenhouse.planter',
    ...GREENHOUSE_WATERING,
    required_slots: ['plant_name', 'container_label'],
    headline: 'Water the {plant_name} in the greenhouse',
    card_body: 'Water {container_label} until water runs from the bottom.',
    instructions: [
      SLOWLY_THROUGH_THE_PLANTER,
      'Water the mix at the base of the plants, not over the leaves. Do it in the morning so the leaves dry by night.',
    ].join('\n'),
    diary: { headline: WATERED_THE_PLANT_IN_THE_GREENHOUSE, note: UNTIL_IT_RAN_FROM_THE_PLANTER },
    success_criterion: MIX_DAMP_THROUGH,
  },
  {
    id: 'water.outdoor.bed_mixed',
    ...OUTDOOR_WATERING,
    ...MIXED_BED,
    required_slots: MIXED_PLANTS_IN_A_BED,
    card_body: `${GIVE_THE_DEPTH} ${SOIL_AT_THE_BASE}`,
    instructions: [GIVE_THE_DEPTH, IN_A_BED, SOIL_AT_THE_BASE].join('\n'),
    diary: {
      headline: WATERED_MIXED_PLANTS,
      note: 'About {water_depth} over {container_label}, at the base of the plants.',
    },
    success_criterion: SOIL_DAMP_BELOW_THE_SURFACE,
  },
  {
    id: 'water.outdoor.bed_mixed_keep_it_even',
    ...OUTDOOR_WATERING,
    ...MIXED_BED,
    required_slots: [...MIXED_PLANTS_IN_A_BED, 'fault_names'],
    card_body: GIVE_THE_DEPTH,
    instructions: [GIVE_THE_DEPTH, IN_A_BED, SOIL_AT_THE_BASE, KEEP_IT_EVEN].join('\n'),
    diary: { headline: WATERED_MIXED_PLANTS, note: STEADY_WATERING_NOTE },
    success_criterion: SOIL_EVENLY_DAMP,
  },
  {
    id: 'water.greenhouse.bed_mixed',
    ...GREENHOUSE_WATERING,
    ...MIXED_BED,
    required_slots: MIXED_PLANTS_IN_A_BED,
    card_body: GIVE_THE_DEPTH,
    instructions: [GIVE_THE_DEPTH, IN_A_BED, SOIL_AT_THE_BASE_IN_THE_MORNING].join('\n'),
    diary: { headline: WATERED_MIXED_PLANTS, note: AT_THE_BASE_IN_THE_GREENHOUSE_NOTE },
    success_criterion: SOIL_DAMP_THROUGH,
  },
  {
    id: 'water.outdoor.planters',
    ...OUTDOOR_WATERING,
    ...PLANTER_ROUND_HEADED_BY_NAMES,
    instructions: [EACH_PLANTER, SLOWLY_THROUGH_EACH_PLANTER, MIX_AT_THE_BASE].join('\n'),
  },
  {
    id: 'water.indoor.planters',
    ...INDOOR_WATERING,
    ...PLANTER_ROUND_UNDER_COVER,
    instructions: [
      EACH_PLANTER,
      SLOWLY_THROUGH_EACH_PLANTER,
      MIX_AT_THE_BASE,
      'Empty any saucer after a few minutes so the roots do not sit in water.',
    ].join('\n'),
  },
  {
    id: 'water.indoor.planters_before_shoots',
    ...INDOOR_WATERING,
    ...PLANTER_ROUND_UNDER_COVER,
    instructions: [
      EACH_PLANTER,
      'Gently water the potting mix until water runs out of the bottom of each one.',
      'Empty any saucer after a few minutes so the seeds do not sit in water.',
    ].join('\n'),
  },
  {
    id: 'water.greenhouse.planters',
    ...GREENHOUSE_WATERING,
    ...PLANTER_ROUND_HEADED_BY_NAMES,
    instructions: [EACH_PLANTER, SLOWLY_THROUGH_EACH_PLANTER, MIX_AT_THE_BASE].join('\n'),
  },
] as const satisfies readonly TemplateDraft[];

type WaterTemplate = (typeof WATER_TEMPLATES)[number];

function hasCoveredCopy(
  template: WaterTemplate,
): template is Extract<WaterTemplate, { readonly id: keyof typeof COVERED_WATERING_SWAPS }> {
  return template.id in COVERED_WATERING_SWAPS;
}

export const COVERED_WATERING_TEMPLATES = WATER_TEMPLATES.filter(hasCoveredCopy).map((template) =>
  coveredWateringTemplate(template, COVERED_WATERING_SWAPS[template.id]),
);
