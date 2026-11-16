import { type TaskTemplate } from './task-template.js';
import { TEMPERATURE } from './measurement-slots.js';

export const FROST_PROTECT_TEMPLATES = [
  {
    id: 'frost.protect.cover',
    family: 'frost.protect',
    work_group: 'frost.protect.cover',
    required_slots: [
      'plant_name',
      'planting_ids',
      'container_label',
      'frost_night',
      'frost_probability_percent',
      'temperature_min',
    ],
    measurement_slots: { temperature_min: TEMPERATURE },
    headline: 'Cover the {plant_name}',
    card_body:
      'Frost is likely {frost_night}, with a low of about {temperature_min}. Cover {container_label} before dark.',
    instructions: [
      'Frost is likely {frost_night}, with a low of about {temperature_min}.',
      'Before dark, cover the plants with frost cloth, an old sheet or an upside-down pot.',
      'Take the cover off in the morning once the air has warmed up.',
    ].join('\n'),
    diary: {
      headline: 'Covered the {plant_name} against frost',
      note: 'Covered {container_label} before dark, with a low of about {temperature_min} forecast.',
    },
    success_criterion: 'The plants look the same in the morning as they did at dusk.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.bring_in',
    family: 'frost.protect',
    work_group: 'frost.protect.bring_in',
    required_slots: [
      'plant_names',
      'carried_plant_names',
      'planting_ids',
      'frost_night',
      'frost_probability_percent',
      'temperature_min',
    ],
    measurement_slots: { temperature_min: TEMPERATURE },
    headline: 'Bring the {plant_names} in',
    card_body:
      'Frost is likely {frost_night}, low about {temperature_min}. Bring them in before dark, or cover a heavy planter with frost cloth.',
    instructions: [
      'Frost is likely {frost_night}, with a low of about {temperature_min}.',
      'Carry the {carried_plant_names} indoors or into a garage before dark.',
      'If a planter is too heavy to move, cover it with frost cloth instead.',
      'Put them back outside in the morning once the air has warmed up.',
    ].join('\n'),
    diary: {
      headline: 'Brought the {carried_plant_names} in against frost',
      note: 'Brought the {carried_plant_names} in before dark, with a low of about {temperature_min} forecast.',
    },
    diary_when_covered: {
      headline: 'Covered the {carried_plant_names} against frost',
      note: 'Covered the {carried_plant_names} before dark, with a low of about {temperature_min} forecast.',
    },
    success_criterion: 'The plants look the same in the morning as they did at dusk.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.last_picking',
    family: 'frost.protect',
    work_group: 'frost.protect.last_picking',
    required_slots: [
      'plant_names',
      'container_label',
      'frost_night',
      'frost_probability_percent',
      'temperature_min',
    ],
    measurement_slots: { temperature_min: TEMPERATURE },
    headline: 'Pick everything before the frost',
    card_body:
      "Frost is likely {frost_night}. It'll end the {plant_names} in {container_label}, so pick it all first.",
    instructions: [
      'Frost is likely {frost_night}, with a low of about {temperature_min}.',
      'A frost like that ends the {plant_names} for the year, so this is the last picking.',
      "Pick everything worth having from {container_label} before dark. Whatever the frost touches goes black and soft, and it won't keep.",
    ].join('\n'),
    diary: {
      headline: 'Picked the {plant_names} before the frost',
      note: 'The last picking from {container_label}, with a low of about {temperature_min} forecast.',
    },
    success_criterion: 'Everything worth keeping on the {plant_names} is picked by dark.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.cover_greenhouse',
    family: 'frost.protect',
    work_group: 'frost.protect.cover',
    required_slots: [
      'plant_name',
      'planting_ids',
      'container_label',
      'frost_night',
      'frost_probability_percent',
      'temperature_min',
    ],
    measurement_slots: { temperature_min: TEMPERATURE },
    headline: 'Cover the {plant_name} in the greenhouse',
    card_body:
      "Frost is likely {frost_night}, with a low of about {temperature_min}. An unheated greenhouse won't keep it out.",
    instructions: [
      'Frost is likely {frost_night}, with a low of about {temperature_min}.',
      'An unheated greenhouse gets almost as cold as outside on a clear night. On a frosty night, the glass gives almost no protection.',
      'Cover the plants in {container_label} with frost cloth before dark, or move them indoors for the night.',
      "Uncover them in the morning once the air has warmed up, or they'll cook as soon as the sun is on the glass.",
    ].join('\n'),
    diary: {
      headline: 'Covered the {plant_name} against frost',
      note: 'Covered in the greenhouse before dark, with a low of about {temperature_min} forecast outside.',
    },
    success_criterion: 'The plants look the same in the morning as they did at dusk.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
