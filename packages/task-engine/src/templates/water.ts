import { type TaskTemplate, type MeasurementSlot } from './task-template.js';
import { MILLIMETRES } from './measurement-slots.js';

const WATER_OVER_AREA: MeasurementSlot = { unit: 'mm', rendering: 'water_over_area' };

type LineSwap = readonly [from: string, to: string];

const RAIN_CLAUSE_SWAP: LineSwap = ['{connective_weather_clause}\n', ''];

const COVERED_WATERING_SWAPS = {
  'water.outdoor.dry_spell': [RAIN_CLAUSE_SWAP],
  'water.outdoor.keep_it_even': [RAIN_CLAUSE_SWAP],
  'water.outdoor.planter_dry_spell': [
    RAIN_CLAUSE_SWAP,
    [
      'A planter dries out faster than a bed, so check it again on the next dry day.',
      'Check it again in a day or two.',
    ],
  ],
  'water.outdoor.planter_keep_it_even': [RAIN_CLAUSE_SWAP],
} as const satisfies Readonly<Record<string, readonly LineSwap[]>>;

function swapLine(templateId: string, text: string, [from, to]: LineSwap): string {
  if (!text.includes(from)) {
    throw new Error(`Template ${templateId} no longer holds the line its covered copy replaces.`);
  }
  return text.replace(from, to);
}

function coveredWateringTemplate<const Template extends TaskTemplate>(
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
    model_writable_slots: [],
    fallback_clauses: {},
  };
}

export const WATER_TEMPLATES = [
  {
    id: 'water.outdoor.dry_spell',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: ['plant_name', 'container_label', 'water_depth', 'water_per_area'],
    measurement_slots: {
      water_depth: MILLIMETRES,
      water_per_area: WATER_OVER_AREA,
    },
    headline: 'Water the {plant_name}',
    card_body:
      'Give {container_label} about {water_depth} of water. Water the soil at the base of the plants, not the leaves.',
    instructions: [
      '{connective_weather_clause}',
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      'Water the soil at the base of the plants, not the leaves.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'About {water_depth} over {container_label}, at the base of the plants rather than over the leaves.',
    },
    success_criterion:
      'The soil is damp well below the surface rather than only on top, and the plants that wilted in the afternoon are standing up again by evening.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: "There isn't enough rain in the forecast for this plant.",
    },
  },
  {
    id: 'water.outdoor.keep_it_even',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: [
      'plant_name',
      'container_label',
      'water_depth',
      'water_per_area',
      'fault_names',
    ],
    measurement_slots: {
      water_depth: MILLIMETRES,
      water_per_area: WATER_OVER_AREA,
    },
    headline: 'Water the {plant_name}',
    card_body:
      'Give {container_label} about {water_depth} of water. Steady watering prevents {fault_names}.',
    instructions: [
      '{connective_weather_clause}',
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      'Water the soil at the base of the plants, not the leaves.',
      "Keep it even from here on. Letting the soil dry out and then soaking it causes {fault_names}. It looks like a disease, but it isn't.",
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'About {water_depth} over {container_label}. Steady watering helps prevent {fault_names}.',
    },
    success_criterion:
      'The soil stays evenly damp between waterings instead of swinging from dry to soaked. That helps prevent {fault_names}.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: "There isn't enough rain in the forecast for this plant.",
    },
  },
  {
    id: 'water.outdoor.planter_dry_spell',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Water the {plant_name}',
    card_body: 'Slowly, until water runs from the bottom of {container_label}.',
    instructions: [
      '{connective_weather_clause}',
      'Water the potting mix slowly until water runs out of the bottom of the planter.',
      'Water the mix at the base of the plants, not the leaves.',
      'A planter dries out faster than a bed, so check it again on the next dry day.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'Until water ran from the bottom of {container_label}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and the planter feels heavy when you lift it.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: "There isn't enough rain in the forecast for this plant.",
    },
  },
  {
    id: 'water.outdoor.planter_keep_it_even',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: ['plant_name', 'container_label', 'fault_names'],
    measurement_slots: {},
    headline: 'Water the {plant_name}',
    card_body: 'Water {container_label} until it drains. Steady watering prevents {fault_names}.',
    instructions: [
      '{connective_weather_clause}',
      'Water the potting mix slowly until water runs out of the bottom of the planter.',
      'Water the mix at the base of the plants, not the leaves.',
      "Keep it even from here on. Letting the mix dry out and then soaking it causes {fault_names}. It looks like a disease, but it isn't.",
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'Until water ran from the bottom of {container_label}. Steady watering helps prevent {fault_names}.',
    },
    success_criterion:
      'The mix stays evenly damp between waterings instead of swinging from dry to soaked. That helps prevent {fault_names}.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: "There isn't enough rain in the forecast for this plant.",
    },
  },
  {
    id: 'water.indoor.until_it_drains',
    family: 'water.indoor',
    work_group: 'water.indoor',
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: 'Water the {plant_name}',
    card_body:
      'Water slowly until water runs from the bottom of the pot or tray, then tip out what collects in the saucer.',
    instructions: [
      'Water the potting mix at the base of the {plant_name} until water runs out of the drainage holes.',
      "Empty the saucer after a few minutes so the roots don't sit in water.",
      'Feel the mix first. If it still feels damp, wait a day and water then.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'Until water ran from the bottom of its pot or tray.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and the container feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.indoor.until_it_drains_before_shoots',
    family: 'water.indoor',
    work_group: 'water.indoor',
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: 'Water the {plant_name}',
    card_body:
      'Water the potting mix until water runs from the bottom of the pot or tray, then tip out what collects in the saucer.',
    instructions: [
      'Water the potting mix gently until water runs out of the drainage holes.',
      "Empty the saucer after a few minutes so the seeds don't sit in water.",
      'Feel the mix first. If it still feels damp, wait a day and water then.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'Until water ran from the bottom of the pot or tray.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and the container feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.indoor.trays',
    family: 'water.indoor',
    work_group: 'water.indoor',
    required_slots: ['plant_names', 'planting_ids'],
    measurement_slots: {},
    headline: 'Water the {plant_names} indoors',
    card_body:
      'Water the potting mix until water runs from the bottom of each pot or tray, then tip out what collects in the saucers.',
    instructions: [
      'Water the potting mix in each pot or tray that holds the {plant_names} until water runs out of the drainage holes.',
      "Empty the saucers after a few minutes so the roots don't sit in water.",
      'Feel the mix first. If it still feels damp, wait a day and water then.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_names}',
      note: 'Until water ran from the bottom of each pot or tray.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and each container feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.indoor.trays_before_shoots',
    family: 'water.indoor',
    work_group: 'water.indoor',
    required_slots: ['plant_names', 'planting_ids'],
    measurement_slots: {},
    headline: 'Water the {plant_names} indoors',
    card_body:
      'Water the potting mix until water runs from the bottom of each pot or tray, then tip out what collects in the saucers.',
    instructions: [
      'Gently water the potting mix in each pot or tray that holds the {plant_names} until water runs out of the drainage holes.',
      "Empty the saucers after a few minutes so the seeds don't sit in water.",
      'Feel the mix first. If it still feels damp, wait a day and water then.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_names}',
      note: 'Until water ran from the bottom of each pot or tray.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and each container feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.greenhouse.under_cover',
    family: 'water.greenhouse',
    work_group: 'water.greenhouse',
    required_slots: ['plant_name', 'container_label', 'water_depth', 'water_per_area'],
    measurement_slots: { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA },
    headline: 'Water the {plant_name} in the greenhouse',
    card_body: 'Give {container_label} about {water_depth} of water.',
    instructions: [
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      "Rain outside can't reach these plants, so a wet week outdoors doesn't water them.",
      'Water the soil at the base of the plants. Do it in the morning so the leaves dry by night.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name} in the greenhouse',
      note: 'About {water_depth} over {container_label}, at the base rather than the leaves.',
    },
    success_criterion:
      'The soil is damp right through rather than only on top, and the pots feel heavy when you lift a corner.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.greenhouse.planter',
    family: 'water.greenhouse',
    work_group: 'water.greenhouse',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Water the {plant_name} in the greenhouse',
    card_body: 'Water {container_label} until water runs from the bottom.',
    instructions: [
      'Water the potting mix slowly until water runs out of the bottom of the planter.',
      "Rain outside can't reach these plants, so a wet week outdoors doesn't water them.",
      'Water the mix at the base of the plants, not over the leaves. Do it in the morning so the leaves dry by night.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name} in the greenhouse',
      note: 'Until water ran from the bottom of {container_label}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and the planter feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.outdoor.bed_mixed',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: [
      'plant_names',
      'planting_ids',
      'container_label',
      'water_depth',
      'water_per_area',
    ],
    measurement_slots: { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA },
    headline: 'Water {plant_names}',
    card_body:
      'Give {container_label} about {water_depth} of water. Water the soil at the base of the plants, not the leaves.',
    instructions: [
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      'Water the soil at the base of the plants, not the leaves.',
    ].join('\n'),
    diary: {
      headline: 'Watered {plant_names}',
      note: 'About {water_depth} over {container_label}, at the base of the plants.',
    },
    success_criterion:
      'The soil is damp well below the surface rather than only on top, and the plants that wilted in the afternoon are standing up again by evening.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.outdoor.bed_mixed_keep_it_even',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: [
      'plant_names',
      'planting_ids',
      'container_label',
      'water_depth',
      'water_per_area',
      'fault_names',
    ],
    measurement_slots: { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA },
    headline: 'Water {plant_names}',
    card_body:
      'Give {container_label} about {water_depth} of water. Steady watering prevents {fault_names}.',
    instructions: [
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      'Water the soil at the base of the plants, not the leaves.',
      "Keep it even from here on. Letting the soil dry out and then soaking it causes {fault_names}. It looks like a disease, but it isn't.",
    ].join('\n'),
    diary: {
      headline: 'Watered {plant_names}',
      note: 'About {water_depth} over {container_label}. Steady watering helps prevent {fault_names}.',
    },
    success_criterion:
      'The soil stays evenly damp between waterings instead of swinging from dry to soaked. That helps prevent {fault_names}.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.greenhouse.bed_mixed',
    family: 'water.greenhouse',
    work_group: 'water.greenhouse',
    required_slots: [
      'plant_names',
      'planting_ids',
      'container_label',
      'water_depth',
      'water_per_area',
    ],
    measurement_slots: { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA },
    headline: 'Water {plant_names}',
    card_body: 'Give {container_label} about {water_depth} of water.',
    instructions: [
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      "Rain outside can't reach these plants, so a wet week outdoors doesn't water them.",
      'Water the soil at the base of the plants. Do it in the morning so the leaves dry by night.',
    ].join('\n'),
    diary: {
      headline: 'Watered {plant_names}',
      note: 'About {water_depth} over {container_label}, at the base rather than the leaves.',
    },
    success_criterion:
      'The soil is damp right through rather than only on top, and the plants stand up by evening.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.outdoor.planters',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: ['plant_names', 'planting_ids'],
    measurement_slots: {},
    headline: 'Water your planters',
    card_body: 'Water the {plant_names} planters until water runs from the bottom.',
    instructions: [
      'Water each planter that holds the {plant_names}.',
      'Water the potting mix slowly until water runs out of the bottom of each one.',
      'Water the mix at the base of the plants, not the leaves.',
      'A shallow or small planter dries out faster than a bed, so I ask for it more often.',
    ].join('\n'),
    diary: {
      headline: 'Watered your planters',
      note: 'Until water ran from the bottom of each one: the {plant_names}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and each planter feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.indoor.planters',
    family: 'water.indoor',
    work_group: 'water.indoor',
    required_slots: ['plant_names', 'planting_ids'],
    measurement_slots: {},
    headline: 'Water your planters',
    card_body: 'Water the {plant_names} planters until water runs from the bottom.',
    instructions: [
      'Water each planter that holds the {plant_names}.',
      'Water the potting mix slowly until water runs out of the bottom of each one.',
      'Water the mix at the base of the plants, not the leaves.',
      'Empty any saucer after a few minutes so the roots do not sit in water.',
      'A shallow or small planter dries out faster than a bed, so I ask for it more often.',
    ].join('\n'),
    diary: {
      headline: 'Watered your planters',
      note: 'Until water ran from the bottom of each one: the {plant_names}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and each planter feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.indoor.planters_before_shoots',
    family: 'water.indoor',
    work_group: 'water.indoor',
    required_slots: ['plant_names', 'planting_ids'],
    measurement_slots: {},
    headline: 'Water your planters',
    card_body: 'Water the {plant_names} planters until water runs from the bottom.',
    instructions: [
      'Water each planter that holds the {plant_names}.',
      'Gently water the potting mix until water runs out of the bottom of each one.',
      'Empty any saucer after a few minutes so the seeds do not sit in water.',
      'A shallow or small planter dries out faster than a bed, so I ask for it more often.',
    ].join('\n'),
    diary: {
      headline: 'Watered your planters',
      note: 'Until water ran from the bottom of each one: the {plant_names}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and each planter feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.greenhouse.planters',
    family: 'water.greenhouse',
    work_group: 'water.greenhouse',
    required_slots: ['plant_names', 'planting_ids'],
    measurement_slots: {},
    headline: 'Water your planters',
    card_body: 'Water the {plant_names} planters until water runs from the bottom.',
    instructions: [
      'Water each planter that holds the {plant_names}.',
      'Water the potting mix slowly until water runs out of the bottom of each one.',
      'Water the mix at the base of the plants, not the leaves.',
      "Rain outside can't reach these plants, so they rely on you.",
      'A shallow or small planter dries out faster than a bed, so I ask for it more often.',
    ].join('\n'),
    diary: {
      headline: 'Watered your planters',
      note: 'Until water ran from the bottom of each one: the {plant_names}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and each planter feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];

type WaterTemplate = (typeof WATER_TEMPLATES)[number];

function hasCoveredCopy(
  template: WaterTemplate,
): template is Extract<WaterTemplate, { readonly id: keyof typeof COVERED_WATERING_SWAPS }> {
  return template.id in COVERED_WATERING_SWAPS;
}

export const COVERED_WATERING_TEMPLATES = WATER_TEMPLATES.filter(hasCoveredCopy).map((template) =>
  coveredWateringTemplate(template, COVERED_WATERING_SWAPS[template.id]),
);
