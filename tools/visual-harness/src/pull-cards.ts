import { copyFile, mkdir, readdir, rm } from 'node:fs/promises';
import { join, relative } from 'node:path';
import process from 'node:process';

import { argument, REPO_ROOT } from '@trellis/config';

import { CARDS_DIRECTORY, closureIn } from './vendored-cards.js';

/**
 * `pnpm cards:pull --from <dir>`: refreshes the vendored copy of the design
 * system's cards from a fresh pull of the design project.
 *
 * What it copies is derived rather than listed, and `vendored-cards.ts` is
 * where that derivation lives and says why.
 *
 * It is a copy and never an edit. The two copies are byte-identical by
 * intention: where this repository needs a card changed, the change is made in
 * the design project and pulled, so a later pull cannot quietly undo it.
 *
 * Pulling the design project itself is firstmate's, exactly as `pnpm design:pull`
 * is: the project is reached with `DesignSync`'s read methods and only firstmate
 * holds that credential. So this command takes a directory somebody has already
 * pulled into, which is the same `--from` shape `pnpm design:pull` takes.
 */

/** The flag that says where the fresh pull is. */
const FROM = 'from';

/**
 * Takes out whatever the vendored directory holds that nothing reads any more.
 *
 * A card that stops backing a catalogue entry has to leave, or the directory
 * grows into a second catalogue nobody maintains and a stale card sits there
 * looking like coverage.
 *
 * @param kept - Every file this pull vendored.
 * @returns What it removed.
 */
async function removeWhatIsNoLongerRead(kept: ReadonlySet<string>): Promise<readonly string[]> {
  const held = await readdir(CARDS_DIRECTORY);
  const stale = held.filter((name) => !kept.has(name));
  for (const name of stale) await rm(join(CARDS_DIRECTORY, name));
  return stale;
}

/**
 * Says what the run did, in the repository's own paths.
 *
 * @param vendored - Every file it copied across.
 * @param removed - Every file it took out.
 */
function report(vendored: readonly string[], removed: readonly string[]): void {
  const where = relative(REPO_ROOT, CARDS_DIRECTORY);
  process.stdout.write(`${String(vendored.length)} files vendored into ${where}.\n`);
  for (const name of [...vendored].sort()) process.stdout.write(`  ${name}\n`);
  for (const name of removed) process.stdout.write(`  removed ${name}, which nothing reads now.\n`);
}

/** Refreshes the vendored cards from a fresh pull. */
async function main(): Promise<void> {
  const from = argument(FROM);
  if (from === undefined) {
    process.stderr.write(
      `Usage: pnpm cards:pull --${FROM} <the directory a fresh pull of the design project is in>\n`,
    );
    process.exitCode = 1;
    return;
  }

  const vendored = await closureIn(from);
  await mkdir(CARDS_DIRECTORY, { recursive: true });
  for (const name of vendored) await copyFile(join(from, name), join(CARDS_DIRECTORY, name));

  report([...vendored], await removeWhatIsNoLongerRead(new Set(vendored)));
}

await main();
