import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import type { PlantRecord } from '@trellis/catalogue';
import { build } from 'esbuild';

import { readServedCatalogue } from './src/served-catalogue.js';

const API_DIR = path.dirname(fileURLToPath(import.meta.url));

const LOADS_ITS_OWN_BINARY = ['sharp'];

const NODE_MAJOR = process.versions.node.split('.')[0] ?? '';

/**
 * Writes the entry with the catalogue inside it, because a Vercel function carries only the files
 * its build can trace, and the catalogue is found by listing a directory at run time.
 */
function entryServing(catalogue: readonly PlantRecord[]): string {
  return [
    "import { createApiHandler } from './src/host.ts';",
    `export default createApiHandler(${JSON.stringify(catalogue)});`,
  ].join('\n');
}

const catalogue = await readServedCatalogue();

await build({
  stdin: {
    contents: entryServing(catalogue),
    resolveDir: API_DIR,
    sourcefile: 'entry.ts',
    loader: 'ts',
  },
  outfile: path.join(API_DIR, 'dist/handler.js'),
  bundle: true,
  external: LOADS_ITS_OWN_BINARY,
  sourcemap: 'inline',
  sourcesContent: false,
  platform: 'node',
  format: 'esm',
  target: `node${NODE_MAJOR}`,
  logLevel: 'info',
});

console.log(`Bundled the product API with ${String(catalogue.length)} plants.`);
