import type { TaskFamily } from '@trellis/domain';

import { familyOf, type TemplateId } from './templates.js';

export interface CompletionWords {
  readonly asked: string;
}

const COMPLETION_WORDS_BY_FAMILY: Readonly<Record<TaskFamily, CompletionWords>> = {
  'sow.indoor': { asked: 'sow it' },
  'sow.direct': { asked: 'sow it' },
  'sow.succession': { asked: 'sow it' },
  pot_on: { asked: 'move it to a bigger pot' },
  harden_off: { asked: 'harden it off' },
  transplant: { asked: 'transplant it' },
  graft: { asked: 'graft it' },
  'water.outdoor': { asked: 'water it' },
  'water.indoor': { asked: 'water it' },
  'water.greenhouse': { asked: 'water it' },
  'frost.protect': { asked: 'cover it' },
  'heat.protect': { asked: 'protect it from the heat' },
  thin: { asked: 'thin them' },
  support: { asked: 'put the support in' },
  'prune.pinch': { asked: 'pinch them out' },
  pollinate: { asked: 'watch for the flowers' },
  'light.adjust': { asked: 'adjust the light' },
  'greenhouse.condition': { asked: 'hold the greenhouse' },
  'greenhouse.vent': { asked: 'vent the greenhouse' },
  'greenhouse.read': { asked: 'read the thermometer' },
  harvest: { asked: 'pick it' },
  acquire: { asked: 'get it in' },
  'observe.confirm': { asked: 'check it' },
  end_of_life: { asked: 'clear it' },
};

const COMPLETION_WORDS_BY_TEMPLATE: ReadonlyMap<TemplateId, CompletionWords> = new Map([
  ['frost.protect.bring_in', { asked: 'bring them in' }],
  ['frost.protect.last_picking', { asked: 'pick them' }],
]);

export function completionWordsFor(templateId: TemplateId): CompletionWords {
  return (
    COMPLETION_WORDS_BY_TEMPLATE.get(templateId) ?? COMPLETION_WORDS_BY_FAMILY[familyOf(templateId)]
  );
}
