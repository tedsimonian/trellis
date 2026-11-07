import { type TaskTemplate, type TaskTechnique } from './task-template.js';

const STAKING: TaskTechnique = {
  question: 'How do I tie it in?',
  hide: 'Hide how to tie it in',
  method: [
    'Loop the tie around the support, cross it over itself, then bring it around the stem, so the stem sits in one loop and the support in the other.',
    'That figure eight holds the stem clear of the support and leaves it room to thicken.',
    'Look at the ties every few weeks and loosen any that have gone tight.',
  ].join(' '),
};

export const SUPPORT_TEMPLATES = [
  {
    id: 'support.stake',
    family: 'support',
    work_group: 'support.stake',
    required_slots: ['plant_name', 'container_label', 'support_kind'],
    measurement_slots: {},
    headline: 'Put a {support_kind} in for the {plant_name}',
    card_body:
      'Set the {support_kind} in {container_label} so it stands firm, a little clear of the stem, then tie the main stem to it loosely.',
    instructions: [
      // No consulted source publishes a stake depth for a home garden, so none is stated.
      'Set the {support_kind} in {container_label} until it stands firm when you pull on the top.',
      "Set it a little clear of the stem, so you don't drive it through the roots.",
      "Tie the main stem to it loosely, in a figure eight, so the tie doesn't cut in as the stem thickens.",
    ].join('\n'),
    diary: {
      headline: 'Put a {support_kind} in for the {plant_name}',
      note: 'In far enough to stand firm, set clear of the stem, with the main stem tied loosely to it.',
    },
    success_criterion:
      'The {support_kind} stays put when you pull on the top of it, and the plant stands upright in wind rather than hanging off the tie.',
    technique: STAKING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'support.tie',
    family: 'support',
    work_group: 'support.stake',
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: 'Cage or tie the {plant_name}',
    card_body:
      'Put a cage around the {plant_name}, or tie it to a support that is already in place.',
    instructions: [
      'Put a cage around the {plant_name}, or tie it to a support that is already in place.',
      "Don't push in a new stake now. It can damage the roots.",
      "Tie the main stem loosely, in a figure eight, so the tie doesn't cut in as the stem thickens.",
    ].join('\n'),
    diary: {
      headline: 'Caged or tied the {plant_name}',
      note: 'Caged, or tied loosely to a support already in place.',
    },
    success_criterion: 'The plant stands upright in wind rather than hanging off its support.',
    technique: STAKING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
