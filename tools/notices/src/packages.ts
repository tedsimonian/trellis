import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { REPO_ROOT } from '@trellis/config';
import { z } from 'zod';

import { licenceTextIn } from './licence-file.js';
import type { Notice } from './notice.js';

/**
 * Every package the phone app carries, read out of the dependency tree.
 *
 * `pnpm licenses list` is the reader, which is pnpm's own: this repository's
 * package manager already walks the resolved tree and reports what each package
 * publishes as its licence, so nothing new is installed to ask the question and
 * nothing here re-implements a resolver. A list typed by hand would be wrong
 * the day after it was written, which is the failure a notice screen cannot
 * afford.
 *
 * **The tree read is the app's production one, which is a superset of what the
 * binary carries.** `expo` and `react-native` both declare their own command
 * line tooling as ordinary dependencies, so Metro and the Expo CLI are inside
 * this answer and are not inside the installed app. Narrowing it would mean
 * either bundling the app to find out, which no offline check can do, or
 * keeping a list of what to leave out, which is the hand-maintained list this
 * exists to avoid. A notice too many is a notice; a notice too few is the
 * failure, so the superset is taken deliberately.
 */

/** The workspace package whose dependencies reach a phone. */
const APP_PACKAGE = '@trellis/app';

/**
 * How much of pnpm's answer is read, in bytes.
 *
 * The answer is one JSON document naming every package in the tree, which is
 * about 300 kB for this app today. Eight megabytes is room for that tree to
 * grow many times over and still a bound, because a command reading output it
 * did not write is unbounded until it is given one.
 */
const ANSWER_MAX_BYTES = 8 * 1024 * 1024;

const execFileAsync = promisify(execFile);

/**
 * One row of pnpm's answer.
 *
 * `versions` and `paths` are parallel: a package resolved at two versions is
 * one row carrying both, and the licence file has to be read from the path that
 * belongs to the version being noticed.
 */
const packageRowSchema = z.object({
  name: z.string().min(1),
  versions: z.array(z.string().min(1)).min(1),
  paths: z.array(z.string().min(1)),
  license: z.string().min(1),
  homepage: z.string().optional(),
});

/** The whole answer, keyed by the licence pnpm grouped the rows under. */
const licenceListSchema = z.record(z.string(), z.array(packageRowSchema));

type PackageRow = z.infer<typeof packageRowSchema>;

/** What pnpm says about the app's production tree. */
async function readLicenceList(): Promise<readonly PackageRow[]> {
  const { stdout } = await execFileAsync(
    'pnpm',
    ['licenses', 'list', '--prod', '--json', '--filter', APP_PACKAGE],
    { cwd: REPO_ROOT, maxBuffer: ANSWER_MAX_BYTES },
  );
  const parsed = licenceListSchema.parse(JSON.parse(stdout));
  return Object.values(parsed).flat();
}

/** A value pnpm may answer with as an empty string, as this repository holds it. */
function presentOrNull(value: string | undefined): string | null {
  return value === undefined || value === '' ? null : value;
}

/** One notice per version of one package, each read from its own copy on disk. */
async function noticesFor(row: PackageRow): Promise<readonly Notice[]> {
  return await Promise.all(
    row.versions.map(async (version, index) => ({
      id: null,
      name: row.name,
      version,
      terms: row.license,
      origin: presentOrNull(row.homepage),
      copyright: null,
      text: await licenceTextIn(row.paths[index] ?? null),
    })),
  );
}

/**
 * A notice for every version of every package the app's production tree holds.
 *
 * @returns The notices, unsorted.
 */
export async function packageNotices(): Promise<readonly Notice[]> {
  const rows = await readLicenceList();
  return (await Promise.all(rows.map(noticesFor))).flat();
}
