import { type TaskTemplate } from './task-template.js';

export const POLLINATE_TEMPLATES = [
  {
    id: 'pollinate.by_insects',
    family: 'pollinate',
    work_group: 'pollinate.by_insects',
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: 'Any female {plant_name} flowers yet?',
    card_body:
      'The first flowers are male and fall off. A female flower has a small {plant_name} behind the petals.',
    instructions: [
      'The first flowers are male and fall off. Female flowers open later, each with a small {plant_name} behind the petals.',
      'Leave the open flowers to the bees.',
      'A small fruit that swells and then shrivels was not pollinated.',
    ].join('\n'),
    diary: {
      headline: 'Watched for the female {plant_name} flowers',
      note: 'The first flowers are male and fall off. A female flower has a small {plant_name} already formed behind the petals.',
    },
    success_criterion:
      'A small {plant_name} behind a spent flower keeps swelling instead of yellowing and dropping off. That one was pollinated.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
