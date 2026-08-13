/**
 * What changed between two versions of a design-system document, key by key.
 *
 * The drift check compares content rather than the version the document
 * declares. A version number is a promise somebody has to remember to keep, and
 * it moves when a key is added, removed or renamed, so an edit to a `usage`
 * string is none of those and moves nothing. `usage` is not decoration: it is
 * what decides which type step a heading takes, so a repository reading a stale
 * one is reading a stale rule with nothing to warn it. That is not a
 * hypothetical: on 2026-08-13 the committed token file and the live design
 * project both said version 3.3.0 and differed at
 * `type.scale.titleMedium.usage`.
 *
 * Reading the source of truth cannot be forgotten, which is why this compares
 * the bytes and reports the exact key paths, rather than trusting the number.
 */

/** How one key path differs between the committed document and the fresh one. */
export type DifferenceKind = 'added' | 'removed' | 'changed';

/** One key path that the two documents do not agree on. */
export interface DocumentDifference {
  /** The dotted path to the leaf, such as `type.scale.titleMedium.usage`. */
  readonly path: string;
  readonly kind: DifferenceKind;
  /** The committed value as JSON, or `undefined` where the key is new. */
  readonly committed: string | undefined;
  /** The fresh value as JSON, or `undefined` where the key was dropped. */
  readonly fresh: string | undefined;
}

/** A document flattened to one JSON-encoded value per dotted key path. */
type LeafMap = ReadonlyMap<string, string>;

/**
 * True where a value has children to walk into rather than a value to compare.
 *
 * An array counts, so `motion.easing.standard.0` is a leaf of its own and a
 * changed curve names the coefficient that moved.
 *
 * @param value - Any parsed JSON value.
 * @returns Whether the value is an object or an array.
 */
function hasChildren(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Flattens one value into the leaf map.
 *
 * An empty object or array is recorded as a leaf, so a group that was emptied
 * reads as a change to that group rather than vanishing from the report.
 *
 * @param value - The value at this path.
 * @param path - The dotted path reached so far, empty at the root.
 * @param into - The map being filled.
 */
function flattenInto(value: unknown, path: string, into: Map<string, string>): void {
  const entries = hasChildren(value) ? Object.entries(value) : [];
  if (entries.length === 0) {
    into.set(path, JSON.stringify(value));
    return;
  }
  for (const [key, child] of entries) {
    flattenInto(child, path === '' ? key : `${path}.${key}`, into);
  }
}

/**
 * Flattens a parsed document to one JSON-encoded value per dotted key path.
 *
 * @param document - The parsed document.
 * @returns The leaves, in the document's own key order.
 */
export function leavesOf(document: unknown): ReadonlyMap<string, string> {
  const leaves = new Map<string, string>();
  flattenInto(document, '', leaves);
  return leaves;
}

/**
 * The key paths present in either document, in a stable order.
 *
 * The committed document's own order first, so a report reads down the file the
 * way a person would, then whatever the fresh document added.
 *
 * @param committed - The committed document's leaves.
 * @param fresh - The fresh document's leaves.
 * @returns Every key path, without repeats.
 */
function allPaths(committed: LeafMap, fresh: LeafMap): readonly string[] {
  const added = [...fresh.keys()].filter((path) => !committed.has(path));
  return [...committed.keys(), ...added];
}

/**
 * How one key path differs, or `null` where the two agree.
 *
 * @param path - The dotted key path.
 * @param committed - The committed document's leaves.
 * @param fresh - The fresh document's leaves.
 * @returns The difference, or `null`.
 */
function differenceAt(path: string, committed: LeafMap, fresh: LeafMap): DocumentDifference | null {
  const before = committed.get(path);
  const after = fresh.get(path);
  if (before === after) return null;
  if (before === undefined) return { path, kind: 'added', committed: before, fresh: after };
  if (after === undefined) return { path, kind: 'removed', committed: before, fresh: after };
  return { path, kind: 'changed', committed: before, fresh: after };
}

/**
 * Every key path two design-system documents disagree on.
 *
 * @param committed - The document committed to this repository.
 * @param fresh - The document pulled from the design project.
 * @returns The differences, in the committed document's key order, with keys
 *   only the fresh document has last.
 */
export function documentDifferences(
  committed: unknown,
  fresh: unknown,
): readonly DocumentDifference[] {
  const before = leavesOf(committed);
  const after = leavesOf(fresh);
  return allPaths(before, after)
    .map((path) => differenceAt(path, before, after))
    .filter((difference) => difference !== null);
}
