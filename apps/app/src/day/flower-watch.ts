import type { TemplateId } from '@trellis/task-engine';

const FLOWER_WATCH_TEMPLATE_ID = 'pollinate.by_insects' satisfies TemplateId;

export function watchesFlowers(templateId: string): boolean {
  return templateId === FLOWER_WATCH_TEMPLATE_ID;
}
