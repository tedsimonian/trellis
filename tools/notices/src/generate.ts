import type { GeneratedArtefact } from '@trellis/artefacts';

import { BUNDLED_IDS, bundledNotices } from './bundled.js';
import { noticesModule } from './module.js';
import { byNameAndVersion } from './notice.js';
import { packageNotices } from './packages.js';

/** Where the generated module goes, relative to the repository root. */
const ARTEFACT_PATH = 'apps/app/src/generated/notices.ts';

/**
 * The notice list the app draws, in the order it draws it.
 *
 * The four bundled things keep the order they are declared in, because that
 * order is a statement about what they are: the two faces, then the mark, then
 * the weather. The packages are sorted, because five hundred of them have no
 * order of their own and a stable one is what makes a diff readable.
 *
 * @returns The generated module, as one artefact.
 */
export async function generateAll(): Promise<readonly GeneratedArtefact[]> {
  const bundled = await bundledNotices();
  const packages = [...(await packageNotices())].sort(byNameAndVersion);
  return [
    {
      path: ARTEFACT_PATH,
      contents: noticesModule([...bundled, ...packages], BUNDLED_IDS),
    },
  ];
}
