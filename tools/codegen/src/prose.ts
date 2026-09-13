/**
 * The prose helpers every generated artefact shares.
 *
 * They live apart from the artefacts themselves because two generators now
 * write them: the three artefacts the catalogue produces, and the catch-up
 * migration a later addition produces. One copy of the banner is what keeps
 * every generated file saying the same thing about how it came to exist.
 */

/** How wide a wrapped comment line may be, including its prefix. */
const COMMENT_WIDTH = 100;

/**
 * The banner every generated file carries.
 *
 * Plan section 11.3 requires it, and CI regenerates and diffs, so a
 * hand-edited artefact fails the build rather than drifting quietly.
 *
 * @param commentPrefix - How the target language opens a line comment.
 * @returns The banner, without a trailing newline.
 */
export function banner(commentPrefix: string): string {
  return [
    `${commentPrefix} GENERATED FILE. DO NOT EDIT.`,
    `${commentPrefix} Source of truth: data/enums/*.yaml`,
    `${commentPrefix} Regenerate with: pnpm enums:generate`,
    `${commentPrefix} Adding a value is the extension procedure in docs/enum-extension.md,`,
    `${commentPrefix} not an edit to this file.`,
  ].join('\n');
}

/**
 * Wraps prose at a fixed width and prefixes every line.
 *
 * @param text - The prose to wrap. Internal whitespace is collapsed.
 * @param prefix - What to put in front of every produced line.
 * @param width - Maximum characters per line including the prefix.
 * @returns The wrapped lines, without trailing newlines.
 */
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

/**
 * Renders prose as a TSDoc block comment.
 *
 * @param text - The prose to wrap.
 * @returns The comment, without a trailing newline.
 */
export function docBlock(text: string): string {
  return ['/**', ...wrap(text, ' * '), ' */'].join('\n');
}

/**
 * Renders prose as a run of SQL line comments.
 *
 * @param text - The prose to wrap.
 * @returns The comment, without a trailing newline.
 */
export function sqlComment(text: string): string {
  return wrap(text, '-- ').join('\n');
}
