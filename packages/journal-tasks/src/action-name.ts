import type { TaskFamily } from '@trellis/domain';
import { BRING_IN_TEMPLATE, familyOf, type TemplateId } from '@trellis/task-engine';

const ACTION_NAME_BY_FAMILY: Readonly<Record<TaskFamily, string>> = {
  'sow.indoor': 'How to sow',
  'sow.direct': 'How to sow',
  'sow.succession': 'How to sow',
  pot_on: 'How to pot on',
  harden_off: 'How to harden off',
  transplant: 'How to plant out',
  graft: 'How to graft',
  'water.outdoor': 'How to water',
  'water.indoor': 'How to water',
  'water.greenhouse': 'How to water',
  'frost.protect': 'How to cover',
  'heat.protect': 'How to shade',
  thin: 'How to thin',
  support: 'How to support',
  'prune.pinch': 'How to pinch out',
  pollinate: 'How to pollinate',
  'light.adjust': 'How to adjust the light',
  'greenhouse.condition': 'How to hold the warmth',
  'greenhouse.vent': 'How to vent',
  'greenhouse.read': 'How to read the thermometer',
  harvest: 'How to pick',
  acquire: 'How to get ready',
  'observe.confirm': 'How to check',
  end_of_life: 'How to clear',
};

const ACTION_NAME_BY_TEMPLATE: ReadonlyMap<TemplateId, string> = new Map([
  [BRING_IN_TEMPLATE, 'How to bring in'],
  ['frost.protect.last_picking', 'How to pick'],
  ['harvest.cut', 'How to cut'],
  ['harvest.cut_whole', 'How to cut'],
  ['harvest.lift', 'How to lift'],
]);

export function actionNameFor(templateId: TemplateId): string {
  return ACTION_NAME_BY_TEMPLATE.get(templateId) ?? ACTION_NAME_BY_FAMILY[familyOf(templateId)];
}
