import { type TaskTemplate, type TaskTechnique } from './task-template.js';

const PINCHING_SIDE_SHOOTS: TaskTechnique = {
  question: 'How do I tell a side shoot from a leaf?',
  hide: 'Hide how to tell them apart',
  method: [
    'A leaf joins the main stem on its own. A side shoot comes out of the V between that leaf and the stem, and it carries small leaves of its own.',
    "Take it off while it's still soft and it snaps off cleanly with your fingertips. Left a week, it becomes a stem, and removing it leaves a wound.",
  ].join(' '),
};

const PINCHING_TIPS: TaskTechnique = {
  question: 'How do I pinch out a tip?',
  hide: 'Hide how to pinch out a tip',
  method: [
    'Follow a stem up to the topmost pair of leaves you want to keep, and take off the growth above it just clear of them.',
    'Soft young growth comes away cleanly and needs no tool.',
    'The plant answers by branching from the pair of leaves below the cut, which is how one stem becomes a bushy plant.',
  ].join(' '),
};

export const PINCH_TEMPLATES = [
  {
    id: 'prune.pinch.side_shoots',
    family: 'prune.pinch',
    work_group: 'prune.pinch.side_shoots',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Pinch out the {plant_name} side shoots',
    card_body:
      'Snap off the small shoot that grows in the V between each leaf and the main stem. Do it while the shoots are small.',
    instructions: [
      "A new shoot forms in the V where each leaf meets the main stem. It isn't a leaf, and left alone it becomes a main stem of its own.",
      "Take each one off while it's still small and soft. At that size it snaps off cleanly, with no tool.",
      'Check the plant every week. The shoots come back, and a plant that keeps them all outgrows its support.',
    ].join('\n'),
    diary: {
      headline: 'Pinched out the {plant_name} side shoots',
      note: 'In {container_label}. They come back, so this is a weekly task from here on.',
    },
    success_criterion:
      'The plant keeps one main stem, and the V where each leaf meets it stays empty. New shoots there next week mean this is working, not failing.',
    technique: PINCHING_SIDE_SHOOTS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'prune.pinch.growing_tip',
    family: 'prune.pinch',
    work_group: 'prune.pinch.growing_tip',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Pinch out the {plant_name} tips',
    card_body: 'Cut the top off each stem just above a pair of leaves.',
    instructions: [
      'Cut the top off each stem just above a pair of leaves, leaving two to four leaves on the stem below the cut.',
      'Do it as the stems lengthen, and before any flowers open.',
    ].join('\n'),
    diary: {
      headline: 'Pinched out the {plant_name} tips',
      note: 'In {container_label}.',
    },
    success_criterion:
      'New shoots come away from the pair of leaves below the cut within a week or two, so one stem becomes several.',
    technique: PINCHING_TIPS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
