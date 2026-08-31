import type { GeneratedArtefact } from '@trellis/artefacts';

import { QUOTED_ARMS, type Arm } from './arms.js';
import type { Ledger } from './ledger.js';
import { measureArm, readWorld } from './measure.js';
import type { QuotedRun } from './quoted-run.js';

/** Where the golden file goes, relative to the repository root. */
export const ARTEFACT_PATH = 'tools/simulator-figures/src/generated/simulator-figures.ts';

/** How the generated file is indented before Prettier sees it. */
const JSON_INDENT = 2;

/** The banner the golden file carries, and the two sentences a reader needs on it. */
const HEADER = `// GENERATED FILE. DO NOT EDIT.
// Source of truth: the season simulator, run over the arms declared in
// \`tools/simulator-figures/src/arms.ts\`.
// Regenerate with: pnpm figures:generate
//
// Every figure this repository quotes from \`pnpm simulate:season\`, with the
// sentence that quotes it beside it. \`pnpm figures:check\` fails when a run and
// this file disagree, so a change that moves a quoted figure fails on the
// branch that caused it rather than being found months later.
//
// When it fails: the prose is what moves, unless the disagreement is itself a
// defect. Read the drift report, correct the sentences it names, regenerate,
// and date the reading.

import type { QuotedRun } from '../quoted-run.js';
`;

/**
 * The command line a person types to reproduce one arm.
 *
 * Written into the artefact rather than left to be assembled, because the
 * reader of a moved figure wants the whole report and not the one line the
 * drift check named.
 *
 * @param arm - The arm.
 * @returns The command, on one line.
 */
export function commandFor(arm: Arm): string {
  const spaces = arm.spaces.map((space) => `--space ${space}`).join(' ');
  const budget = arm.timeBudget === null ? '' : ` --time-budget ${arm.timeBudget}`;
  return `pnpm simulate:season ${spaces} --recording ${arm.recording} --behaviour ${arm.behaviour}${budget}`;
}

/**
 * Runs every quoted arm and records what came out.
 *
 * The arms run one after another rather than at once. A run is a whole season
 * walked a day at a time and it is processor-bound, so running fifteen in
 * parallel would not finish sooner and would make the wall-clock figure this
 * gate is judged on depend on the machine it ran on.
 *
 * @returns One record per arm, in the order they are declared.
 */
export async function measureQuotedArms(): Promise<readonly QuotedRun[]> {
  const world = await readWorld(QUOTED_ARMS);
  const runs: QuotedRun[] = [];
  for (const arm of QUOTED_ARMS) {
    const ledger = spokenFor(await measureArm(arm, world), arm);
    runs.push({
      id: arm.id,
      command: commandFor(arm),
      why: arm.why,
      describedBy: arm.describedBy,
      figures: arm.figures.map((quoted) => ({
        figure: quoted.figure,
        claim: quoted.claim,
        value: ledger[quoted.figure] ?? 0,
        quotedBy: quoted.quotedBy,
      })),
      ledger,
    });
  }
  return runs;
}

/**
 * The reading, with a nought written in for every cited figure the run went
 * silent about.
 *
 * A family that produced nothing is absent from a run's own tally rather than
 * written as nought, which is the same distinction the report's silent list
 * makes. A citation turns that silence into a claim: `minneapolis-raised-bed`
 * uncapped is quoted as the fixture the frost grouping did not move, and what
 * that sentence rests on is the bed releasing no frost card at all. So a cited
 * key is always present, and the day the fixture starts releasing one the gate
 * says so.
 *
 * @param ledger - What the run counted.
 * @param arm - The arm, which says which silences are claims.
 * @returns The ledger, in key order.
 */
function spokenFor(ledger: Ledger, arm: Arm): Ledger {
  const spoken: Record<string, number> = { ...ledger };
  for (const quoted of arm.figures) spoken[quoted.figure] ??= 0;
  return Object.fromEntries(Object.entries(spoken).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * The golden file.
 *
 * @param runs - Every measured arm.
 * @returns The one generated file, unformatted. `formatArtefact` finishes it.
 */
export function artefactFor(runs: readonly QuotedRun[]): GeneratedArtefact {
  const contents = `${HEADER}
/** Every season-simulator figure this repository quotes, and where it is quoted. */
export const SIMULATOR_FIGURES: readonly QuotedRun[] = ${JSON.stringify(runs, null, JSON_INDENT)};
`;
  return { path: ARTEFACT_PATH, contents };
}
