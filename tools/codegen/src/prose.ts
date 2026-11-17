const COMMENT_WIDTH = 100;

export const ENUMS_MIGRATION_BANNER = [
  '-- GENERATED FILE. DO NOT EDIT.',
  '-- Source of truth: data/enums/*.yaml',
  '-- Regenerate with: pnpm generate',
  '-- Adding a value is a change to the source of truth above, not an edit to this',
  '-- file, and a value that has shipped is never removed: the new one is added and',
  '-- the old one is left in place.',
].join('\n');

function wrap(text: string, prefix: string, width = COMMENT_WIDTH): readonly string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (current !== '' && prefix.length + current.length + 1 + word.length > width) {
      lines.push(prefix + current);
      current = word;
    } else {
      current = current === '' ? word : `${current} ${word}`;
    }
  }
  lines.push(prefix + current);
  return lines;
}

export function sqlComment(text: string): string {
  return wrap(text, '-- ').join('\n');
}
