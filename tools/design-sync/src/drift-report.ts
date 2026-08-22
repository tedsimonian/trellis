import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { type GeneratedArtefact } from '@trellis/artefacts';
import { REPO_ROOT } from '@trellis/config';

import { documentDifferences, leavesOf, type DocumentDifference } from './document-diff.js';
import { SUNLIGHT_JSON_PATH, TOKENS_JSON_PATH } from './generate.js';

/**
 * What the drift check says beyond naming the files that moved.
 *
 * Naming a file tells a reader that something differs; it does not tell them
 * what, and diffing two thousand-line JSON documents by hand to find one
 * changed sentence is the work this exists to save. So a drifted design-system
 * document is reported key by key.
 */

/**
 * The two artefacts worth diffing, and what to call each in the report.
 *
 * Both are the design system's own files, committed verbatim. The other three
 * artefacts are derived from these, so a difference in one of them is a
 * consequence rather than a cause and needs no report of its own.
 */
const REPORTED_DOCUMENTS = [
  { path: TOKENS_JSON_PATH, label: 'token document' },
  { path: SUNLIGHT_JSON_PATH, label: 'sunlight measurements' },
] as const;

/**
 * How much of a changed value is quoted.
 *
 * The repository formats at 100 columns and a quoted value sits under a
 * 16-character indent, so 80 keeps one value on one line.
 */
const MAX_QUOTED_CHARS = 80;

/**
 * How much of the text before the first change is quoted with it.
 *
 * Two edits of one sentence usually share their opening, so quoting from the
 * start shows the reader eighty identical characters and hides the word that
 * moved. The window opens this far ahead of the change instead, which is enough
 * to place it in the sentence.
 */
const QUOTE_LEAD_CHARS = 16;

/**
 * How many differences are listed before the report gives up counting them out.
 *
 * A pull that renames a group can move hundreds of keys at once, and a wall of
 * them says less than the first few plus a count.
 */
const MAX_LISTED_DIFFERENCES = 20;

/** The key that carries the version both copies declare. */
const VERSION_PATH = 'version';

/**
 * The index at which two values first disagree.
 *
 * @param before - The committed value.
 * @param after - The fresh value.
 * @returns How many leading characters the two share.
 */
function sharedPrefixLength(before: string, after: string): number {
  const limit = Math.min(before.length, after.length);
  let shared = 0;
  while (shared < limit && before[shared] === after[shared]) shared += 1;
  return shared;
}

/**
 * Where both sides of a difference are quoted from.
 *
 * @param difference - The key path that moved.
 * @returns The offset into each value.
 */
function quoteStart(difference: DocumentDifference): number {
  const { committed, fresh } = difference;
  if (committed === undefined || fresh === undefined) return 0;
  const shared = sharedPrefixLength(committed, fresh);
  return shared <= QUOTE_LEAD_CHARS ? 0 : shared - QUOTE_LEAD_CHARS;
}

/**
 * Quotes one side of a difference, windowed onto the change.
 *
 * @param value - The JSON-encoded value, or `undefined` where the key is absent.
 * @param start - The offset to quote from.
 * @returns The text to print.
 */
function quote(value: string | undefined, start: number): string {
  if (value === undefined) return '(absent)';
  const head = start === 0 ? '' : '...';
  const end = start + MAX_QUOTED_CHARS;
  const tail = end < value.length ? '...' : '';
  return `${head}${value.slice(start, end)}${tail}`;
}

/**
 * A JSON-encoded value as a person reads it, which means a string without its
 * quotes. Anything else is already at its most readable encoded.
 *
 * @param encoded - The value as `JSON.stringify` left it.
 * @returns The text to print.
 */
function plain(encoded: string): string {
  const value: unknown = JSON.parse(encoded);
  return typeof value === 'string' ? value : encoded;
}

/**
 * The three lines one difference is reported as.
 *
 * @param difference - The key path that moved.
 * @returns The lines, already indented under the file they belong to.
 */
function linesFor(difference: DocumentDifference): readonly string[] {
  const start = quoteStart(difference);
  return [
    `    ${difference.path} ${difference.kind}`,
    `      committed ${quote(difference.committed, start)}`,
    `      fresh     ${quote(difference.fresh, start)}`,
  ];
}

/**
 * The line that says the version number would not have caught this.
 *
 * It is the whole reason this report exists, so it is stated rather than left
 * for the reader to notice: two copies can carry the same version and still
 * disagree, because a version moves when a key is added, removed or renamed and
 * an edited value is none of those.
 *
 * @param committed - The committed document's leaves.
 * @param fresh - The fresh document's leaves.
 * @returns The line, or nothing when the versions differ or are not declared.
 */
function versionLines(committed: unknown, fresh: unknown): readonly string[] {
  const declared = leavesOf(committed).get(VERSION_PATH);
  if (declared === undefined || declared !== leavesOf(fresh).get(VERSION_PATH)) return [];
  return [
    `    Both copies say version ${plain(declared)}, so the version number would not have caught this.`,
  ];
}

/**
 * How the listed differences are capped, and what is said about the rest.
 *
 * @param differences - Every difference found.
 * @returns The lines for the listed ones, and a count of any left out.
 */
function listedLines(differences: readonly DocumentDifference[]): readonly string[] {
  const listed = differences.slice(0, MAX_LISTED_DIFFERENCES).flatMap(linesFor);
  const remaining = differences.length - MAX_LISTED_DIFFERENCES;
  return remaining <= 0 ? listed : [...listed, `    ...and ${String(remaining)} more.`];
}

/**
 * Reports one drifted document key by key.
 *
 * @param artefact - The artefact as the generator produced it, which is the
 *   fresh copy when the pull was given `--from`.
 * @param label - What to call this document in the report.
 * @returns The lines, or nothing when the file cannot be read or parsed.
 */
async function reportDocument(
  artefact: GeneratedArtefact,
  label: string,
): Promise<readonly string[]> {
  const parsed = await parsedPair(artefact);
  if (parsed === null) return [];

  const differences = documentDifferences(parsed.committed, parsed.fresh);
  if (differences.length === 0) return [];

  const counted =
    differences.length === 1 ? '1 key differs' : `${String(differences.length)} keys differ`;
  return [
    '',
    `  ${artefact.path}, ${label}: ${counted}.`,
    ...listedLines(differences),
    ...versionLines(parsed.committed, parsed.fresh),
  ];
}

/** A drifted artefact's two sides, parsed. */
interface ParsedPair {
  readonly committed: unknown;
  readonly fresh: unknown;
}

/**
 * Parses both sides of a drifted artefact.
 *
 * A file that cannot be read or is not JSON is not reported on: the check has
 * already named it, and a parse failure of its own would say less than that.
 *
 * @param artefact - The freshly generated artefact.
 * @returns Both parsed documents, or `null`.
 */
async function parsedPair(artefact: GeneratedArtefact): Promise<ParsedPair | null> {
  try {
    const committed: unknown = JSON.parse(
      await readFile(path.join(REPO_ROOT, artefact.path), 'utf8'),
    );
    return { committed, fresh: JSON.parse(artefact.contents) };
  } catch {
    return null;
  }
}

/**
 * Explains a drift check's file list, one design-system document at a time.
 *
 * @param artefacts - Every artefact the generator produced.
 * @param drifted - The repository-relative paths that no longer match.
 * @returns The lines printed under the file list.
 */
export async function explainDrift(
  artefacts: readonly GeneratedArtefact[],
  drifted: readonly string[],
): Promise<readonly string[]> {
  const reports = await Promise.all(
    REPORTED_DOCUMENTS.map(async (document) => {
      const artefact = artefacts.find((candidate) => candidate.path === document.path);
      if (artefact === undefined || !drifted.includes(document.path)) return [];
      return reportDocument(artefact, document.label);
    }),
  );
  return reports.flat();
}
