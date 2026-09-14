import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { format, getFileInfo, resolveConfig } from 'prettier';

export interface GeneratedArtefact {
  /** Path relative to the repository root. */
  readonly path: string;
  readonly contents: string;
  readonly verbatim?: boolean;
}

export async function formatArtefact(artefact: GeneratedArtefact): Promise<GeneratedArtefact> {
  if (artefact.verbatim === true) return artefact;

  const absolute = path.join(REPO_ROOT, artefact.path);
  // Prettier ships no SQL parser and throws when asked to format one.
  const { inferredParser } = await getFileInfo(absolute);
  if (inferredParser === null) return artefact;

  const options = await resolveConfig(absolute);
  const contents = await format(artefact.contents, { ...options, filepath: absolute });
  return { ...artefact, contents };
}

export async function writeArtefact(artefact: GeneratedArtefact): Promise<void> {
  const absolute = path.join(REPO_ROOT, artefact.path);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, artefact.contents, 'utf8');
}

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
