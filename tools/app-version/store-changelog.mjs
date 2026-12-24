/**
 * Writes a gardener-facing changelog line from a changeset summary. The line
 * carries the summary alone, with no commit hash and no package name.
 */
function getReleaseLine(changeset) {
  const summary = changeset.summary.trim();
  if (summary.length === 0) return '';
  const [firstLine, ...rest] = summary.split('\n').map((line) => line.trimEnd());
  if (firstLine === undefined) return '';
  if (rest.length === 0) return `- ${firstLine}`;
  return `- ${firstLine}\n${rest.map((line) => `  ${line}`).join('\n')}`;
}

/** Drops dependency bookkeeping. The store changelog names only what a gardener can see. */
function getDependencyReleaseLine() {
  return '';
}

export default { getReleaseLine, getDependencyReleaseLine };
