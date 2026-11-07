const FLOWER_WATCH_TEMPLATE_ID = 'pollinate.by_insects';

export function watchesFlowers(templateId: string): boolean {
  return templateId === FLOWER_WATCH_TEMPLATE_ID;
}
