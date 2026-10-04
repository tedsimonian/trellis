import type { TaskFamily } from '@trellis/domain';

import { familyOf } from './templates.js';

export interface CompletionWords {
  readonly asked: string;
  readonly claimed: string;
}

const COMPLETION_WORDS_BY_FAMILY: Readonly<Record<TaskFamily, CompletionWords>> = {
  'sow.indoor': { asked: 'sow it', claimed: 'sown them' },
  'sow.direct': { asked: 'sow it', claimed: 'sown them' },
  'sow.succession': { asked: 'sow it', claimed: 'sown them' },
  pot_on: { asked: 'pot it on', claimed: 'potted it on' },
  harden_off: { asked: 'harden it off', claimed: 'hardened it off' },
  transplant: { asked: 'plant it out', claimed: 'planted it out' },
  graft: { asked: 'graft it', claimed: 'grafted it' },
  'water.outdoor': { asked: 'water it', claimed: 'watered it' },
  'water.indoor': { asked: 'water it', claimed: 'watered it' },
  'water.greenhouse': { asked: 'water it', claimed: 'watered it' },
  'frost.protect': { asked: 'cover it', claimed: 'covered it' },
  'heat.protect': { asked: 'protect it from the heat', claimed: 'protected it from the heat' },
  thin: { asked: 'thin them', claimed: 'thinned them' },
  support: { asked: 'put the support in', claimed: 'put the support in' },
  'prune.pinch': { asked: 'pinch them out', claimed: 'pinched them out' },
  pollinate: { asked: 'watch for the flowers', claimed: 'watched for them' },
  'light.adjust': { asked: 'adjust the light', claimed: 'adjusted the light' },
  'greenhouse.condition': { asked: 'hold the greenhouse', claimed: 'held the greenhouse' },
  'greenhouse.vent': { asked: 'vent the greenhouse', claimed: 'vented the greenhouse' },
  'greenhouse.read': { asked: 'read the thermometer', claimed: 'read the thermometer' },
  harvest: { asked: 'pick it', claimed: 'picked it' },
  acquire: { asked: 'get it in', claimed: 'got it in' },
  'observe.confirm': { asked: 'check it', claimed: 'checked it' },
  end_of_life: { asked: 'clear it', claimed: 'cleared it' },
};

const COMPLETION_WORDS_BY_TEMPLATE: ReadonlyMap<string, CompletionWords> = new Map([
  ['frost.protect.last_picking', { asked: 'pick them', claimed: 'picked them' }],
]);

export function completionWordsFor(templateId: string): CompletionWords {
  return (
    COMPLETION_WORDS_BY_TEMPLATE.get(templateId) ?? COMPLETION_WORDS_BY_FAMILY[familyOf(templateId)]
  );
}
