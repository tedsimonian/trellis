import { access, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

import { REPO_ROOT } from '@trellis/config';

import { PROTOTYPE_SURFACES } from './surfaces.js';

/**
 * What the comparison reads off the design system, and how that set is derived.
 *
 * The cards are the reference half of `pnpm shots compare`, so a copy of them
 * has to be in the repository: reaching the design project needs a credential
 * and CI deliberately has none. What is vendored is what the comparison reads
 * and nothing else, which is the card file behind every catalogue entry, the
 * shared stylesheet those cards load, and every asset any of them names.
 *
 * **The set is derived rather than listed.** The card files come off the
 * catalogue's own `card.file` fields and the assets come off what those files
 * really reference, so an entry pointed at a new card brings that card with it
 * and a card that stops backing an entry leaves. A hand-kept list would be a
 * silent hole in the refresh the day somebody adds a surface, which is the same
 * argument `tools/lint` makes about its chunks.
 *
 * It is one function over a directory rather than one per caller, because the
 * refresh asks it of a fresh pull and the test asks it of the vendored copy,
 * and two spellings of "what does the comparison need" is two places for them
 * to disagree.
 */

/** Where the vendored copy of the cards lives. `../cards`, beside `src`. */
export const CARDS_DIRECTORY = join(REPO_ROOT, 'tools/visual-harness/cards');

/**
 * The one stylesheet every card loads.
 *
 * Checked by name here and checked again in the browser, because this is the
 * failure that photographs as an answer: a card served without it renders as
 * unstyled markup on a white page, which scores as catastrophic drift rather
 * than as the missing file it is.
 */
export const SHARED_STYLESHEET = 'ds-shared.css';

/**
 * The three ways a card asks the browser for a file it needs to draw itself.
 *
 * A stylesheet on a `<link>`, an element's `src`, and a `url()` inside CSS.
 * One pattern each rather than one alternation over all three, because each
 * carries its own capture group and reading three small patterns is cheaper
 * than counting groups in a large one.
 */
const FETCHED = [
  /<link\b[^>]*\bhref\s*=\s*"([^"]*)"/giu,
  /\bsrc\s*=\s*"([^"]*)"/giu,
  /url\(\s*['"]?([^'")]+)['"]?\s*\)/giu,
];

/**
 * What is not a file to copy.
 *
 * A fragment is an in-document `<use>`, a scheme is somewhere else entirely,
 * and a value carrying a quote or a `+` is a string a script is building rather
 * than a path anything can resolve.
 */
const NOT_A_FILE = /^$|^#|^[a-z][a-z0-9+.-]*:|^\/\/|['+]/iu;

/**
 * Every local file one card asks the browser to fetch.
 *
 * **An `<a href>` between two cards is deliberately not one of them.** The cards
 * cross-reference each other heavily, so following those would vendor the whole
 * design system to draw one specimen, and the capture never navigates: it opens
 * the card file the catalogue names and photographs a specimen on it.
 *
 * @param source - The card's own text.
 * @returns The file names it loads, each once and stripped of any path.
 */
function referencedBy(source: string): readonly string[] {
  const found = new Set<string>();
  for (const pattern of FETCHED) {
    for (const [, named] of source.matchAll(pattern)) {
      const wanted = (named ?? '').trim();
      if (NOT_A_FILE.test(wanted)) continue;
      found.add(basename(wanted));
    }
  }
  return [...found];
}

/**
 * The card files the catalogue names, in the order the catalogue names them.
 *
 * @returns Each file once.
 */
export function cardFiles(): readonly string[] {
  const files = PROTOTYPE_SURFACES.map((surface) => surface.card?.file).filter(
    (file): file is string => file !== undefined,
  );
  return [...new Set(files)];
}

/**
 * Reads a file the comparison needs, and says who needed it when it is absent.
 *
 * @param directory - The directory being asked.
 * @param name - The file.
 * @param wanted - One clause saying why it is wanted.
 * @returns Its text.
 * @throws {Error} When the directory does not hold it.
 */
async function textOf(directory: string, name: string, wanted: string): Promise<string> {
  try {
    return await readFile(join(directory, name), 'utf8');
  } catch {
    throw new Error(`${name} is ${wanted} and is not in ${directory}.`);
  }
}

/**
 * Proves an asset is there without reading it as text.
 *
 * @param directory - The directory being asked.
 * @param name - The asset.
 * @throws {Error} When the directory does not hold it.
 */
async function assetIn(directory: string, name: string): Promise<void> {
  try {
    await access(join(directory, name));
  } catch {
    throw new Error(`${name} is named by a card and is not in ${directory}.`);
  }
}

/**
 * Everything the comparison reads, measured against one directory.
 *
 * The stylesheet and the catalogue's cards first, in the catalogue's own order,
 * and then the assets those files name, so a caller copying the answer across
 * writes the stylesheet before anything asks for it.
 *
 * @param directory - A fresh pull of the design project, or the vendored copy.
 * @returns Every file name, each once.
 * @throws {Error} When the directory is missing one of them.
 */
export async function closureIn(directory: string): Promise<readonly string[]> {
  const named = [SHARED_STYLESHEET, ...cardFiles()];
  const assets = new Set<string>();
  for (const name of named) {
    const source = await textOf(directory, name, 'read by the comparison');
    for (const asset of referencedBy(source)) assets.add(asset);
  }

  const closure = [...named];
  for (const asset of assets) {
    if (closure.includes(asset)) continue;
    await assetIn(directory, asset);
    closure.push(asset);
  }
  return closure;
}
