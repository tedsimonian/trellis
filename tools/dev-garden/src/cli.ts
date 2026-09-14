import { parseArgs } from 'node:util';

import { climateCellKey, loadClimateCells } from '@trellis/climate';
import {
  refuseAProjectThatIsGone,
  REPOSITORY_ENV_FILE_NAMES,
  runCommandLine,
} from '@trellis/config';
import { resolvePublishTarget } from '@trellis/crop-publish';
import { loadGuardedCell, loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';

import { createDevGardenClient, loadGarden } from './apply.js';

const SUCCESS = 0;

const ISO_DATE_LENGTH = 10;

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

  const target = resolvePublishTarget();
  await refuseAProjectThatIsGone(
    target.projectRef,
    `${REPOSITORY_ENV_FILE_NAMES.development} at the repository root`,
  );

  const space = await loadSpaceFile(values.space);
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
