import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { REPO_ROOT } from '@trellis/config';

import type { Citation, QuotedFigure } from './arms.js';
import { ARTEFACT_PATH } from './generate.js';
import type { QuotedRun } from './quoted-run.js';

/**
 * Saying which sentence has to change, rather than only which number moved.
 *
 * A check that reports "308 became 307" sends a reader to the simulator, and one
 * that also names the sentence quoting the 308 sends them to the fix. That is
 * the same argument `tools/design-sync/src/drift-report.ts` makes about a token
 * document of a thousand keys, said here about a paragraph nobody would think
 * to grep.
 */

/** How many moved figures are listed for one run before the rest are counted. */
const MAX_LISTED_PER_RUN = 12;

/** One figure that moved, and what the repository says about it. */
interface MovedFigure {
  readonly figure: string;
  readonly was: number | undefined;
  readonly now: number | undefined;
  readonly claim: string | null;
  readonly quotedBy: readonly Citation[];
}

/** One figure's two readings, and whatever the repository says about it. */
function movedFigure(
  figure: string,
  committed: QuotedRun,
  fresh: QuotedRun,
  cited: QuotedFigure | undefined,
): MovedFigure {
  return {
    figure,
    was: committed.ledger[figure],
    now: fresh.ledger[figure],
    claim: cited === undefined ? null : cited.claim,
    quotedBy: cited === undefined ? [] : cited.quotedBy,
  };
}

/** Every figure of one run that moved, cited ones first. */
function movedFigures(committed: QuotedRun, fresh: QuotedRun): readonly MovedFigure[] {
  const keys = [
    ...new Set([...Object.keys(committed.ledger), ...Object.keys(fresh.ledger)]),
  ].sort();
  const cited = new Map(fresh.figures.map((entry) => [entry.figure, entry]));
  const moved = keys
    .filter((key) => committed.ledger[key] !== fresh.ledger[key])
    .map((figure) => movedFigure(figure, committed, fresh, cited.get(figure)));
  // A quoted figure is what a person has to go and rewrite, so it is read first
  // and the rest of the block is the evidence for what moved it.
  return [
    ...moved.filter((entry) => entry.claim !== null),
    ...moved.filter((e) => e.claim === null),
  ];
}

/** A figure's two readings, or the word for a figure that appeared or went silent. */
function reading(value: number | undefined): string {
  return value === undefined ? 'silent' : String(value);
}

/** The lines for one moved figure. */
function linesFor(moved: MovedFigure): readonly string[] {
  const heading = `    ${moved.figure}: ${reading(moved.was)} -> ${reading(moved.now)}`;
  if (moved.claim === null) return [heading];
  return [
    `${heading}   ${moved.claim}`,
    ...moved.quotedBy.map((citation) => `      quoted in ${citation.file}: "${citation.anchor}"`),
  ];
}

/** The lines for one run whose reading moved. */
function reportRun(committed: QuotedRun, fresh: QuotedRun): readonly string[] {
  const moved = movedFigures(committed, fresh);
  if (moved.length === 0) return [];
  const listed = moved.slice(0, MAX_LISTED_PER_RUN);
  const remaining = moved.length - listed.length;
  const quoted = moved.filter((entry) => entry.claim !== null).length;
  return [
    '',
    `  ${fresh.id}: ${String(moved.length)} figures moved, ${String(quoted)} of them quoted.`,
    `    ${fresh.command}`,
    ...listed.flatMap(linesFor),
    ...(remaining > 0 ? [`    ...and ${String(remaining)} more.`] : []),
  ];
}

/**
 * The reading the repository holds today, or null where it cannot be read.
 *
 * The committed file is a TypeScript module and this command runs under `tsx`,
 * so it is imported rather than parsed. A file that is missing or will not load
 * is not reported on: the check has already named it, and a load failure of its
 * own would say less than that.
 *
 * @returns The committed runs, or null.
 */
async function committedRuns(): Promise<readonly QuotedRun[] | null> {
  try {
    const module: unknown = await import(pathToFileURL(path.join(REPO_ROOT, ARTEFACT_PATH)).href);
    const runs = (module as { SIMULATOR_FIGURES?: unknown }).SIMULATOR_FIGURES;
    return Array.isArray(runs) ? (runs as readonly QuotedRun[]) : null;
  } catch {
    return null;
  }
}

/**
 * Explains a drift check, one quoted run at a time.
 *
 * @param fresh - The runs this session measured.
 * @returns The lines printed under the file list.
 */
export async function explainDrift(fresh: readonly QuotedRun[]): Promise<readonly string[]> {
  const committed = await committedRuns();
  if (committed === null) return [];

  const before = new Map(committed.map((run) => [run.id, run]));
  const lines = fresh.flatMap((run) => {
    const was = before.get(run.id);
    return was === undefined
      ? ['', `  ${run.id}: a new arm, with no committed reading to compare against.`]
      : reportRun(was, run);
  });
  const gone = committed
    .filter((run) => !fresh.some((entry) => entry.id === run.id))
    .map((run) => ['', `  ${run.id}: an arm that is no longer declared.`])
    .flat();
  if (lines.length === 0 && gone.length === 0) return [];

  return [
    ...lines,
    ...gone,
    '',
    '  The prose is what moves, unless the disagreement is itself a defect.',
    '  Correct each sentence named above, regenerate, and date the reading.',
  ];
}
