import { type TaskTemplate } from './task-template.js';
import { TEMPERATURE } from './measurement-slots.js';

export const GREENHOUSE_CONDITION_TEMPLATES = [
  {
    id: 'greenhouse.condition.hold_band',
    family: 'greenhouse.condition',
    work_group: 'greenhouse.condition.hold_band',
    required_slots: [
      'plant_name',
      'day_temp_min',
      'day_temp_max',
      'night_temp_min',
      'night_temp_max',
      'damage_temp_min',
    ],
    measurement_slots: {
      day_temp_min: TEMPERATURE,
      day_temp_max: TEMPERATURE,
      night_temp_min: TEMPERATURE,
      night_temp_max: TEMPERATURE,
      damage_temp_min: TEMPERATURE,
    },
    headline: 'Keep the {plant_name} at the right warmth',
    card_body:
      '{day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night. Below {damage_temp_min} it stops setting fruit.',
    instructions: [
      'This plant wants {day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night.',
      "Below {damage_temp_min} it stops setting fruit, so that's the number to watch.",
      'Open a vent if it climbs above {day_temp_max}, and close up before dark.',
    ].join('\n'),
    diary: {
      headline: 'Kept the {plant_name} at the right warmth',
      note: '{day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night.',
    },
    success_criterion:
      'The thermometer sits inside the band by day and by night, and the plant keeps setting fruit rather than flowering and dropping it.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'greenhouse.condition.vent_above',
    family: 'greenhouse.condition',
    work_group: 'greenhouse.condition.hold_band',
    required_slots: ['day_temp_max'],
    measurement_slots: { day_temp_max: TEMPERATURE },
    headline: 'Open the vents above {day_temp_max}',
    card_body: 'Close them before dark.',
    instructions: [
      'Open the vents when the greenhouse goes above {day_temp_max}.',
      "Close them before dark to hold the day's warmth.",
    ].join('\n'),
    diary: {
      headline: 'Vented the greenhouse',
      note: 'Opened above {day_temp_max}, closed before dark.',
    },
    success_criterion: 'The greenhouse stays at or below {day_temp_max} by day.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
