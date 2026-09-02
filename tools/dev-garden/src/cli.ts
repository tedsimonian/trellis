import { parseArgs } from 'node:util';

import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { runCommandLine } from '@trellis/command-line';
import { refuseAProjectThatIsGone, REPOSITORY_ENV_FILE_NAMES } from '@trellis/config';
import { resolvePublishTarget } from '@trellis/crop-publish';
import { loadGuardedCell, loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';

import { createDevGardenClient, loadGarden } from './apply.js';

/**
 * Loads a committed garden fixture into the Supabase project the named
 * environment file points at. Both files name the one database, read on 2
 * September 2026, so either environment writes to the database every installed
 * build reads. AGENTS.md, under "One database", is where that project is
 * named.
 *
 * Read that before running it. It writes to a live hosted project rather than
 * a local one, and a garden in a project the scheduler reaches is a garden the
 * hourly daily pass plans for and the daily digest sends real notifications
 * about.
 *
 * Onboarding writes a garden to the device first and to the database second, so
 * a fresh project holds no garden until somebody sets one up in the app and the
 * scheduler has nothing to plan for there. See "The engine" in AGENTS.md. This
 * is the stand-in, and it is a development command rather than a product path:
 * the fixtures under `data/fixtures` are the same ones the simulator runs, so a
 * pass against a garden loaded here plans against exactly the garden the
 * printed season does.
 *
 * It is deliberately not in CI. It needs a secret and it writes to a live
 * project, which is the same reason `pnpm crops:publish` is not in CI either.
 *
 *   pnpm dev:garden --space fixtures/minneapolis-app-seed.yaml --profile <uuid>
 */

/** The exit code a shell reads as success. */
const SUCCESS = 0;

/** The length of `YYYY-MM-DD`, which is the front of an ISO timestamp. */
const ISO_DATE_LENGTH = 10;

/**
 * Runs the load.
 *
 * @param argv - The process arguments, as `process.argv`.
 * @returns The exit code.
 * @throws {Error} When an argument is missing, or a read or a write fails.
 */
export async function run(argv: readonly string[]): Promise<number> {
  const { values } = parseArgs({
    args: [...argv.slice(2)],
    options: {
      space: { type: 'string' },
      profile: { type: 'string' },
    },
  });
  if (values.space === undefined || values.profile === undefined) {
    throw new Error(
      'Usage: pnpm dev:garden --space fixtures/<file>.yaml --profile <the profile that will own it>',
    );
  }

  // The project is settled before anything else is done, so a run aimed at a
  // project that is not there says so rather than loading a garden first.
  // `.env` is not in git, so nothing merged can correct the copy on somebody's
  // machine.
  const target = resolvePublishTarget();
  await refuseAProjectThatIsGone(
    target.projectRef,
    `${REPOSITORY_ENV_FILE_NAMES.development} at the repository root`,
  );

  const space = await loadSpaceFile(values.space);
  // The guard refuses a garden with no derived cell, and says which command
  // derives one, in the same words every other tool refuses in. What gets
  // stored is the measured cell rather than the guarded one, because the guard
  // runs where a cell is read and storing its output would run it twice.
  await loadGuardedCell(space, new Date().toISOString().slice(0, ISO_DATE_LENGTH));
  const key = climateCellKey(space.location.latitude, space.location.longitude);
  const measured = (await loadClimateCells()).get(key);
  if (measured === undefined) throw new Error(`No climate cell for ${key}.`);

  const records = new Map((await loadValidatedCrops()).map((record) => [record.slug, record]));
  const client = createDevGardenClient(target.url, target.secretKey);
  const loaded = await loadGarden(client, values.profile, space, measured, records);

  console.log(
    `Loaded ${space.name} into ${target.projectRef} as ${loaded.spaceId}: ` +
      `${String(loaded.containers)} containers, ${String(loaded.plantings)} plantings.`,
  );
  return SUCCESS;
}

await runCommandLine(run);
