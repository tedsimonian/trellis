import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

/**
 * Reading a licence text out of whatever directory holds it.
 *
 * A package publishes its licence as a file at its own root, under one of a
 * handful of names, and a bundled asset does the same beside the asset itself.
 * So there is one reader for both, and it takes a directory rather than a
 * package: nothing here knows what a dependency tree is.
 */

/**
 * What a licence file is called.
 *
 * `LICENSE`, `LICENCE`, `COPYING` and `NOTICE`, in any case, with anything a
 * publisher hangs off the stem: `LICENSE.md`, `LICENSE-MIT.txt`,
 * `LICENSE.BSD`. Both spellings, because both are published.
 */
const LICENCE_FILE = /^(?:licen[cs]e|copying|notice)(?:[-_.][\w-]+)*$/i;

/**
 * The extensions that make a matching name a source file rather than a notice.
 *
 * `license-check.js` and `license.json` both answer to the stem above, and
 * neither is a licence. Excluded by extension rather than by a longer stem
 * pattern, because the stem is the part publishers vary.
 */
const NOT_A_NOTICE = /\.(?:c?[jt]sx?|mjs|mts|cts|json|map|ya?ml|lock)$/i;

/** What separates two licence files of one package, where a package ships two. */
const BETWEEN_FILES = '\n\n';

/** The byte order mark some publishers leave at the head of a text file. */
const BYTE_ORDER_MARK = '\uFEFF';

/**
 * A licence text as this repository stores it.
 *
 * Line endings are normalised and the outer whitespace is trimmed, and nothing
 * else is touched: a licence is quoted rather than edited. Both are here so
 * that the same file produces the same bytes whichever machine unpacked it,
 * which is what lets the drift check mean anything.
 *
 * @param text - The file as it was published.
 * @returns The same text, normalised.
 */
function normalised(text: string): string {
  return text.replaceAll(BYTE_ORDER_MARK, '').replaceAll('\r\n', '\n').trim();
}

/**
 * Whether one file name is a licence file rather than anything else.
 *
 * Exported because the gate over the bundled assets reads the same answer: a
 * licence file committed beside a font that no notice claims is a notice the
 * app would ship without.
 *
 * @param name - The file name, without its directory.
 * @returns Whether it is a licence file.
 */
export function isLicenceFile(name: string): boolean {
  return LICENCE_FILE.test(name) && !NOT_A_NOTICE.test(name);
}

/**
 * The licence files at the root of a directory, in a stable order.
 *
 * A directory that cannot be read answers with none rather than throwing: a
 * package whose licence is missing is an ordinary state that the notice states,
 * and it must not stop the other five hundred being written.
 *
 * @param directory - The absolute path to read.
 * @returns The file names, sorted by code unit.
 */
async function licenceFilesIn(directory: string): Promise<readonly string[]> {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && isLicenceFile(entry.name))
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
}

/**
 * Every licence text at the root of one directory, as one text.
 *
 * Joined rather than picked between, because a package that ships two licence
 * files ships both on purpose: `xcode` publishes a `LICENSE` and a `NOTICE`,
 * and Apache-2.0 asks for the second to travel with the first.
 *
 * @param directory - The absolute path to read, or null where there is none.
 * @returns The licence text, or null where the directory publishes none.
 */
export async function licenceTextIn(directory: string | null): Promise<string | null> {
  if (directory === null) return null;
  const files = await licenceFilesIn(directory);
  const texts = await Promise.all(
    files.map(async (file) => normalised(await readFile(path.join(directory, file), 'utf8'))),
  );
  const joined = texts.filter((text) => text !== '').join(BETWEEN_FILES);
  return joined === '' ? null : joined;
}

/**
 * One licence text, from a file this repository commits itself.
 *
 * Unlike the reader above this one throws, because a bundled asset names its
 * own licence file: a name that no longer resolves means the file moved or was
 * deleted, and shipping the asset without its notice is the exact failure the
 * notice screen exists to prevent.
 *
 * @param file - The absolute path to the committed licence file.
 * @returns The licence text.
 */
export async function committedLicenceText(file: string): Promise<string> {
  return normalised(await readFile(file, 'utf8'));
}
