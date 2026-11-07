import { type TaskTemplate, type TaskTechnique } from './task-template.js';
import { CENTIMETRES } from './measurement-slots.js';

export const THINNING: TaskTechnique = {
  question: 'How do I thin?',
  hide: 'Hide how to thin',
  method: [
    'Snip the weaker seedling of each close pair at soil level. Leave the stronger one standing.',
    "Don't pull it. Pulling disturbs the roots you keep.",
  ].join(' '),
};

export const THIN_TEMPLATES = [
  {
    id: 'thin.seedlings_planter',
    family: 'thin',
    work_group: 'thin.seedlings',
    required_slots: ['plant_name', 'container_label', 'plants_per_container'],
    measurement_slots: {},
    headline: 'Thin the {plant_name} seedlings',
    card_body:
      'In {container_label}, snip out the smaller seedlings so {plants_per_container} {plants_per_container:seedling|seedlings} {plants_per_container:is|are} left.',
    instructions:
      'In {container_label}, snip out the smaller seedlings so {plants_per_container} {plants_per_container:seedling|seedlings} {plants_per_container:is|are} left standing.',
    diary: {
      headline: 'Thinned the {plant_name} seedlings',
      note: '{plants_per_container} {plants_per_container:seedling|seedlings} {plants_per_container:is|are} left standing in {container_label}.',
    },
    success_criterion:
      "What's left standing has light and room on every side. It thickens up over the next week or two instead of stretching upward.",
    technique: THINNING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'thin.seedlings_indoors',
    family: 'thin',
    work_group: 'thin.seedlings',
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: 'Thin the {plant_name} seedlings',
    card_body: 'In the pot or tray, snip out the smaller seedlings so each one left has room.',
    instructions:
      'In the pot or tray, snip out the smaller seedlings so each one left standing has room on every side.',
    diary: {
      headline: 'Thinned the {plant_name} seedlings',
      note: 'The ones left standing in the pot or tray have room on every side.',
    },
    success_criterion:
      'The seedlings left standing have light and room on every side, and they thicken up over the next week or two instead of stretching upward.',
    technique: THINNING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'thin.seedlings',
    family: 'thin',
    work_group: 'thin.seedlings',
    required_slots: ['plant_name', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Thin the {plant_name} seedlings',
    card_body:
      'Snip out the smaller seedlings so the ones left standing are about {spacing} apart.',
    instructions:
      'Snip out the smaller seedlings so the ones left standing are about {spacing} apart.',
    diary: {
      headline: 'Thinned the {plant_name} seedlings',
      note: 'The ones left standing are about {spacing} apart.',
    },
    success_criterion:
      'The seedlings left standing have light and room on every side, and they thicken up over the next week or two instead of stretching upward.',
    technique: THINNING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
