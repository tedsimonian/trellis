import { parseArgs } from 'node:util';

import { climateCellKey, loadClimateCells } from '@trellis/climate';
import {
  refuseAProjectThatIsGone,
  REPOSITORY_ENV_FILE_NAMES,
  resolveHostedProject,
} from '@trellis/config';
import { createSecretKeyClient } from '@trellis/db/secret-key-client';
import { formatIsoDate } from '@trellis/domain';
import { loadGuardedCell, loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';

import { loadGarden } from './apply.js';

const SUCCESS = 0;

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

  const project = resolveHostedProject();
  await refuseAProjectThatIsGone(
    project.projectRef,
    `${REPOSITORY_ENV_FILE_NAMES.development} at the repository root`,
  );

  const space = await loadSpaceFile(values.space);
  await loadGuardedCell(space, formatIsoDate(new Date()));
  const key = climateCellKey(space.location.latitude, space.location.longitude);
  const measured = (await loadClimateCells()).get(key);
  if (measured === undefined) throw new Error(`No climate cell for ${key}.`);

  const records = new Map((await loadValidatedCrops()).map((record) => [record.slug, record]));
  const client = createSecretKeyClient(project.url, project.secretKey);
  const loaded = await loadGarden(client, values.profile, space, measured, records);

  console.log(
    `Loaded ${space.name} into ${project.projectRef} as ${loaded.spaceId}: ` +
      `${String(loaded.containers)} containers, ${String(loaded.plantings)} plantings.`,
  );
  return SUCCESS;
}
