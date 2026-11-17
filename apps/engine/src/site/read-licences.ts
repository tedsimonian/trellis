import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { z } from 'zod';

import type { Licence } from './pages.js';

const APP_DIR = path.join(REPO_ROOT, 'apps', 'app');

const manifestSchema = z.object({
  name: z.string(),
  version: z.string(),
  license: z.union([z.string(), z.object({ type: z.string() })]).optional(),
});

const appDependenciesSchema = z.object({ dependencies: z.record(z.string(), z.string()) });

const UNLISTED = 'Not listed';

async function readManifest(directory: string): Promise<unknown> {
  return JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8')) as unknown;
}

async function licenceOf(dependency: string): Promise<Licence> {
  const manifest = manifestSchema.parse(
    await readManifest(path.join(APP_DIR, 'node_modules', dependency)),
  );
  const { license } = manifest;
  return {
    name: manifest.name,
    version: manifest.version,
    licence: typeof license === 'string' ? license : (license?.type ?? UNLISTED),
  };
}

export async function readAppLicences(): Promise<readonly Licence[]> {
  const { dependencies } = appDependenciesSchema.parse(await readManifest(APP_DIR));
  const outside = Object.keys(dependencies).filter((name) => !name.startsWith('@trellis/'));
  const licences = await Promise.all(outside.map(licenceOf));
  return licences.sort((first, second) => first.name.localeCompare(second.name));
}
