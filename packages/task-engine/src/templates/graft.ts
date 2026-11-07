import { type TaskTemplate } from './task-template.js';

export const GRAFT_TEMPLATES = [
  {
    id: 'graft.onto_rootstock',
    family: 'graft',
    work_group: 'graft',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Graft the {plant_name} onto the rootstock',
    card_body:
      'Onto the rootstock in {container_label}, then bind the join and keep it out of direct sun until it takes.',
    instructions: [
      'Cut the scion and the rootstock so the two cut faces meet along as much of their length as they can, and line up the green layer just under the bark on at least one side.',
      "Hold them together and bind the join firmly, then seal it so it can't dry out.",
      'The plant now lives where the rootstock is, so tell me which container that is and everything I plan for it follows it there.',
      'Keep it out of direct sun and out of the wind while the join knits, and leave the binding on until the two have grown together.',
    ].join('\n'),
    diary: {
      headline: 'Grafted the {plant_name}',
      note: 'Onto the rootstock in {container_label}, and the join bound and sealed.',
    },
    success_criterion:
      'The scion stays plump instead of shriveling, and within a few weeks it puts out new growth of its own. That new growth is what tells you the join has taken.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
] as const satisfies readonly TaskTemplate[];
