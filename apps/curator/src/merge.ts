import { format, resolveConfig } from 'prettier';
import { Document, isCollection, isNode, parseDocument } from 'yaml';

/**
 * How the document is written back before Prettier sees it.
 *
 * The width matches the hand-authored records, so a folded block of curator
 * prose comes back out wrapped where it already was rather than reflowing the
 * whole paragraph onto one line. Prettier owns everything else about the layout,
 * which is why nothing here tries to guess quote or flow style.
 */
const YAML_OUTPUT = { lineWidth: 80 } as const;

/** A path into a YAML document, as the `yaml` package wants it. */
type NodePath = readonly (string | number)[];

/**
 * True when two values are the same data, compared structurally.
 *
 * Used to decide whether a node has to be replaced. An unchanged node keeps
 * its own YAML node, and therefore keeps its comment.
 */
function same(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (Array.isArray(left) && Array.isArray(right)) return sameArray(left, right);
  if (isPlainObject(left) && isPlainObject(right)) return sameObject(left, right);
  return false;
}

/** True when two arrays hold the same data, element by element. */
function sameArray(left: readonly unknown[], right: readonly unknown[]): boolean {
  return left.length === right.length && left.every((item, index) => same(item, right[index]));
}

/** True when two plain objects hold the same data, key by key. */
function sameObject(left: Record<string, unknown>, right: Record<string, unknown>): boolean {
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => key in right && same(left[key], right[key]))
  );
}

/** True when a value is a plain object the merge should descend into. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Applies a new value onto a YAML document in place, touching only what changed.
 *
 * The curated records carry the curation reasoning in comments, and a naive
 * save that stringifies a parsed object throws every one of them away. That is
 * a real loss: the comment above a frost offset is often the only place the
 * anchor a source used is written down. So the save edits the document rather
 * than replacing it, and every node whose value did not change keeps its
 * comment. A node whose value did change loses its own inline comment, which is
 * right: the comment described the old number.
 *
 * @param document - The document parsed from the file on disk.
 * @param next - The validated record to write.
 * @param path - Where in the document this call is working. Empty at the root.
 */
function applyInto(document: Document, next: unknown, path: NodePath): void {
  // The node decides whether to descend and its plain value decides whether to
  // replace. `getIn` returns a node for a collection and a value for a scalar,
  // so the conversion happens here rather than being assumed either way. At the
  // root the node is `contents`, which no path can reach.
  const node: unknown = path.length === 0 ? document.contents : document.getIn(path, true);
  const currentValue: unknown = isNode(node) ? node.toJSON() : node;

  if (!isPlainObject(next) || !isCollection(node)) {
    if (!same(currentValue, next)) document.setIn(path, next);
    return;
  }

  const current = currentValue as Record<string, unknown>;
  applyChildren(document, current, next, path);
  deleteRemovedKeys(document, current, next, path);
}

/** Descends into every key the new value carries. */
function applyChildren(
  document: Document,
  current: Record<string, unknown>,
  next: Record<string, unknown>,
  path: NodePath,
): void {
  for (const [key, value] of Object.entries(next)) {
    // A schema default that fills in an empty list or map is not curation, and
    // writing it into every field group would add a line of noise per group for
    // no information. It goes in only once it holds something.
    const absent = !(key in current);
    if (absent && isEmptyCollection(value)) continue;
    applyInto(document, value, [...path, key]);
  }
}

/**
 * Removes every key the document still has and the new value does not.
 *
 * A field the curator cleared has to leave the file. Leaving it would let the
 * form and the file disagree, which is the one thing a round trip must not do.
 */
function deleteRemovedKeys(
  document: Document,
  current: Record<string, unknown>,
  next: Record<string, unknown>,
  path: NodePath,
): void {
  for (const key of Object.keys(current)) {
    if (!(key in next)) document.deleteIn([...path, key]);
  }
}

/** True for `[]` and `{}`, which is what a schema default fills an untouched group with. */
function isEmptyCollection(value: unknown): boolean {
  if (Array.isArray(value)) return value.length === 0;
  return isPlainObject(value) && Object.keys(value).length === 0;
}

/**
 * Renders a record as YAML, keeping the comments the file already had.
 *
 * Prettier runs last, for the same reason the enum generator runs it: a curated
 * record is checked by `pnpm format` like every other file, and a tool that
 * writes almost-house-style YAML would put a whitespace diff in front of the
 * next person for every save.
 *
 * @param file - Absolute path the text will be written to.
 * @param existing - The file's current text, or null for a record being created.
 * @param next - The validated record.
 * @returns The YAML to write.
 */
export async function renderYaml(
  file: string,
  existing: string | null,
  next: unknown,
): Promise<string> {
  const document = existing === null ? new Document(next) : parseDocument(existing);
  if (existing !== null) applyInto(document, next, []);
  const options = await resolveConfig(file);
  return format(document.toString(YAML_OUTPUT), { ...options, filepath: file });
}
