import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ENUM_SOURCE_DIR, REPO_ROOT } from '@trellis/config';

import { loadEnumSources, type EnumSource } from './enum-source.js';
import { driftedArtefacts, generateAll, type GeneratedArtefact } from './generate.js';

/**
 * Writes one artefact, creating its directory if needed.
 *
 * @param artefact - The artefact to write.
 */
async function write(artefact: GeneratedArtefact): Promise<void> {
  const absolute = path.join(REPO_ROOT, artefact.path);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, artefact.contents, 'utf8');
}

/** Writes every artefact over the copy in the repository. */
async function runGenerate(
  sources: readonly EnumSource[],
  artefacts: readonly GeneratedArtefact[],
): Promise<number> {
  for (const artefact of artefacts) {
    await write(artefact);
    console.log(`wrote ${artefact.path}`);
  }
  console.log(`\n${String(sources.length)} enumerations, ${String(artefacts.length)} artefacts.`);
  return 0;
}

/**
 * Reports any artefact on disk that the generator would not produce today.
 *
 * This is the check that makes the generated files trustworthy: a hand edit and
 * a stale regeneration look identical from here, and both are refused.
 */
async function runCheck(
  _sources: readonly EnumSource[],
  artefacts: readonly GeneratedArtefact[],
): Promise<number> {
  const drifted = await driftedArtefacts(artefacts);
  if (drifted.length === 0) {
    console.log(`${String(artefacts.length)} generated enum artefacts match data/enums. No drift.`);
    return 0;
  }

  console.error('Generated enum artefacts are out of date or were edited by hand:\n');
  for (const file of drifted) {
    console.error(`  ${file}`);
  }
  console.error('\nRun `pnpm enums:generate` and commit the result.');
  return 1;
}

/** What the command can be asked to do, keyed by the word that asks for it. */
const MODES = { generate: runGenerate, check: runCheck } as const;

/** One of the words `MODES` is keyed by. */
export type Mode = keyof typeof MODES;

/** The exit code a mode the command does not know produces. */
const USAGE_EXIT_CODE = 2;

/**
 * Reads the mode off the argument vector.
 *
 * Generating is the default, because that is what someone editing an
 * enumeration wants and `check` is what continuous integration asks for.
 *
 * @param argv - The process argument vector, injected so this is testable.
 * @returns The mode, or null when the word is not one this command knows.
 */
export function modeFrom(argv: readonly string[]): Mode | null {
  const requested = argv[2] ?? 'generate';
  return requested === 'generate' || requested === 'check' ? requested : null;
}

/**
 * Runs the codegen command.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  const mode = modeFrom(argv);
  if (mode === null) {
    console.error('usage: codegen <generate|check>');
    return USAGE_EXIT_CODE;
  }

  const sources = await loadEnumSources(ENUM_SOURCE_DIR);
  return MODES[mode](sources, await generateAll(sources));
}
