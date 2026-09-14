import { movesThePlant, type TaskFamily } from '@trellis/domain';

import { TEMPLATES_BY_ID } from './templates.js';

function familyOfTemplate(templateId: string): TaskFamily | null {
  return TEMPLATES_BY_ID.get(templateId)?.family ?? null;
}

export function jobMovesThePlant(templateId: string): boolean {
  const family = familyOfTemplate(templateId);
  return family !== null && movesThePlant(family);
}
