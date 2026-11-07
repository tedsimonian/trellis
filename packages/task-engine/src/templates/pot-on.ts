import { type TaskTemplate } from './task-template.js';

export const POT_ON_TEMPLATES = [
  {
    id: 'pot_on.into_a_bigger_pot',
    family: 'pot_on',
    work_group: 'pot_on',
    required_slots: ['plant_name', 'plant_count'],
    measurement_slots: {},
    // No consulted source publishes the pot size a seedling steps through, so none is stated.
    headline: 'Move the {plant_name} to {plant_count:a bigger pot|bigger pots}',
    card_body:
      'Move the {plant_name} into {plant_count:a bigger pot|bigger pots}, as deep as {plant_count:it was|they were} growing before. Then water {plant_count:it|them} well.',
    instructions: [
      'The roots have filled the pot. Left there, they circle around it and the plant stops growing.',
      'Water {plant_count:it|them} an hour beforehand. Then tip {plant_count:it|each one} out instead of pulling it up by the stem, so the root ball comes out whole.',
      'Set it in the new pot as deep as it was growing before, and fill in around it. Then water it well so the potting mix settles against the roots.',
      'Moving {plant_count:it|them} to {plant_count:its|their} spot is a separate task later.',
    ].join('\n'),
    diary: {
      headline: 'Moved the {plant_name} to {plant_count:a bigger pot|bigger pots}',
      note: 'Into {plant_count:a bigger pot|bigger pots}, as deep as before.',
    },
    success_criterion: 'The {plant_name} keeps growing without a setback.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
