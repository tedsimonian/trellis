import { readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

import { REPO_ROOT } from '@trellis/config';
import { OPERATOR } from '@trellis/domain';

import { sitePages } from './pages.js';
import { readNativeLicences } from './read-licences.js';

const SITE_DIR = path.join(REPO_ROOT, 'apps', 'engine', 'public');

const pages = sitePages(OPERATOR, await readNativeLicences());
const stale: string[] = [];

for (const page of pages) {
  const file = path.join(SITE_DIR, page.file);
  let written: string;
  try {
    written = await readFile(file, 'utf8');
  } catch {
    stale.push(page.file);
    continue;
  }
  if (written !== page.html) stale.push(page.file);
}

if (stale.length === 0) {
  console.log(`${String(pages.length)} engine site pages match the source they are written from.`);
} else {
  console.error('Engine site pages are missing or were edited after they were written:\n');
  for (const file of stale) console.error(`  apps/engine/public/${file}`);
  console.error(
    '\nRun `pnpm generate` and commit the result. These pages are written from source, never typed in by hand.',
  );
  process.exitCode = 1;
}
