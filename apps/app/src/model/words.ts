export const DEFAULT_SPACE_NAME = 'My garden';

export function spaceInSentence(name: string): string {
  return name === DEFAULT_SPACE_NAME ? 'your garden' : name;
}

export function andList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${String(items.at(-1))}`;
}

export function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
