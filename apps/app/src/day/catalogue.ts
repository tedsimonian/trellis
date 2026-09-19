import type { TaskFamily } from '@trellis/domain';
import { TEMPLATES_BY_ID, type TaskTechnique } from '@trellis/task-engine';

// Decision 0002: an unknown template id is read, not thrown on.
export function familyOrNone(templateId: string): TaskFamily | null {
  return TEMPLATES_BY_ID.get(templateId)?.family ?? null;
}

export function workGroupOrItsOwn(templateId: string): string {
  return TEMPLATES_BY_ID.get(templateId)?.work_group ?? templateId;
}

export function techniqueOrNone(templateId: string): TaskTechnique | null {
  return TEMPLATES_BY_ID.get(templateId)?.technique ?? null;
}
