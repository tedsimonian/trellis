import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { OPERATOR, OPERATOR_NOT_SET } from '@trellis/domain';

import { sitePages } from './pages.js';
import { readNativeLicences } from './read-licences.js';

export const SITE_DIR = path.join(REPO_ROOT, 'apps', 'engine', 'public');

export async function writeSite(): Promise<readonly string[]> {
  const unset = Object.entries(OPERATOR).filter(([, value]) => value === OPERATOR_NOT_SET);
  if (unset.length > 0) {
    throw new Error(
      `The site would print "${OPERATOR_NOT_SET}" for ${unset.map(([name]) => name).join(' and ')}. ` +
        'Fill OPERATOR in packages/domain/src/site.ts first.',
    );
  }
  await mkdir(SITE_DIR, { recursive: true });
  const pages = sitePages(OPERATOR, await readNativeLicences());
  await Promise.all(pages.map((page) => writeFile(path.join(SITE_DIR, page.file), page.html)));
  return pages.map((page) => page.file);
}
