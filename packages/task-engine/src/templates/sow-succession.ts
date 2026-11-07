import { type TaskTemplate } from './task-template.js';
import { MILLIMETRES } from './measurement-slots.js';

export const SOW_SUCCESSION_TEMPLATES = [
  {
    id: 'sow.succession.next_batch',
    family: 'sow.succession',
    work_group: 'sow.succession',
    required_slots: ['plant_name', 'container_label', 'sow_depth', 'days_since_last_sowing'],
    measurement_slots: { sow_depth: MILLIMETRES },
    headline: 'Sow another batch of {plant_name}',
    card_body:
      'Sow a few more {plant_name} seeds in {container_label}, about {sow_depth} deep. The last sowing was {days_since_last_sowing} {days_since_last_sowing:day|days} ago.',
    instructions: [
      'Sow a few seeds about {sow_depth} deep. Cover them and press the soil down gently.',
      "Leave what's already growing where it is.",
    ].join('\n'),
    diary: {
      headline: 'Sowed another batch of {plant_name}',
      note: 'A few more seeds in {container_label}, about {sow_depth} deep. The last sowing was {days_since_last_sowing} {days_since_last_sowing:day|days} before.',
    },
    success_criterion: 'Young plants come up behind the ones already growing.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
