import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { format, getFileInfo, resolveConfig } from 'prettier';

/**
 * One generated file: where it goes, what goes in it, and who may format it.
 *
 * Two generators produce these, the enumeration catalogue and the design
 * tokens, and a third will follow. What they share is not the content but the
 * contract: a generated file is written from its source, formatted the way the
 * repository formats everything else, and compared against the copy on disk so
 * that a hand edit fails the build.
 */
export interface GeneratedArtefact {
  /** Path relative to the repository root. */
  readonly path: string;
  readonly contents: string;
  /**
   * True when the bytes are not this repository's to touch.
   *
   * A verbatim artefact is a file another system owns, committed here so that
   * what is derived from it can be checked offline. Formatting it would change
   * the very bytes the check is about, so it is skipped here and listed in
   * `.prettierignore` for the same reason.
   */
  readonly verbatim?: boolean;
}

/**
 * Runs an artefact through Prettier, using the repository's own configuration.
 *
 * A generated file is checked by two gates that would otherwise disagree:
 * `pnpm format` demands the repository's house style, and the generator's own
 * check demands that regenerating produces no diff. Formatting here is what
 * makes both true at once, and it means a generator emits the exact bytes the
 * formatter would rather than approximating them by hand.
 *
 * @param artefact - The artefact as the generator assembled it.
 * @returns The same artefact, formatted, unless nothing may format it.
 */
export async function formatArtefact(artefact: GeneratedArtefact): Promise<GeneratedArtefact> {
  if (artefact.verbatim === true) return artefact;

  const absolute = path.join(REPO_ROOT, artefact.path);
  // Prettier ships no SQL parser, so a migration is left exactly as written.
  // Asking it to format one throws rather than passing the file through.
  const { inferredParser } = await getFileInfo(absolute);
  if (inferredParser === null) return artefact;

  const options = await resolveConfig(absolute);
  const contents = await format(artefact.contents, { ...options, filepath: absolute });
  return { ...artefact, contents };
}

/**
 * Writes one artefact over the copy in the repository, creating its directory
 * if needed.
 *
 * @param artefact - The artefact to write.
 */
export async function writeArtefact(artefact: GeneratedArtefact): Promise<void> {
  const absolute = path.join(REPO_ROOT, artefact.path);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, artefact.contents, 'utf8');
}

/**
 * The artefacts whose file on disk is no longer what the generator produces.
 *
 * This is what every `*:check` script fails on. It catches two different
 * mistakes with one comparison: a source edited without regenerating, and a
 * generated file edited by hand despite its banner.
 *
 * @param artefacts - Freshly generated artefacts.
 * @returns The repository-relative paths that drifted, in generation order.
 */
export async function driftedArtefacts(
  artefacts: readonly GeneratedArtefact[],
): Promise<readonly string[]> {
  const drifted: string[] = [];
  for (const artefact of artefacts) {
    let current: string | null;
    try {
      current = await readFile(path.join(REPO_ROOT, artefact.path), 'utf8');
    } catch {
      current = null;
    }
    if (current !== artefact.contents) drifted.push(artefact.path);
  }
  return drifted;
}
