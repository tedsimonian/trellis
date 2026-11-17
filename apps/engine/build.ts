import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { REPO_ROOT } from '@trellis/config';
import { build } from 'esbuild';

import { writeSite } from './src/site/write-site.js';

// Vercel's Node builder compiles the entry it is given and not TypeScript reached through
// `node_modules`. https://vercel.com/docs/functions/runtimes/node-js
// Nothing belongs in `vercel.json`'s `includeFiles`: a glob reaching outside the project root lands
// in the function's `filePathMap` without copying the files, leaving it without `.env`.
const ROUTES = [
  { entry: 'apps/engine/src/handler.ts', outfile: 'apps/engine/dist/inngest.js' },
  { entry: 'apps/engine/src/identity/handler.ts', outfile: 'apps/engine/dist/identity.js' },
  {
    entry: 'apps/engine/src/sensors/handler.ts',
    outfile: 'apps/engine/dist/sensors-connect.js',
  },
] as const;

const ROOT_ANCHOR = fileURLToPath(import.meta.resolve('@trellis/config'));

// Vercel runs the build on the Node version the project is configured for.
const NODE_MAJOR = process.versions.node.split('.')[0] ?? '';

// `require` is not defined in an ES module and esbuild leaves the calls it cannot rewrite.
const REQUIRE_SHIM = [
  "import { createRequire as __createRequire } from 'node:module';",
  'const require = __createRequire(import.meta.url);',
].join('\n');

const BYTES_PER_KIB = 1024;

function depthBelowRoot(target: string): number {
  return path.relative(REPO_ROOT, path.dirname(target)).split(path.sep).length;
}

function checkRootResolution(outfile: string): void {
  const anchor = depthBelowRoot(ROOT_ANCHOR);
  const emitted = depthBelowRoot(outfile);
  if (anchor === emitted) return;
  throw new Error(
    `The bundle would sit ${emitted} directories below the repository root and @trellis/config resolves that root from ${anchor}. ` +
      'Every path the deployed function derives from the root, .env among them, would move with it. ' +
      'Put the bundle back at that depth, or change how the root is resolved; do not adjust one of the two on its own.',
  );
}

/**
 * Bundles one route into a self-contained ES module that its committed `api/` entry re-exports.
 * Vercel matches `api/` before any build runs, and its Node builder compiles only the entry it is
 * given, never TypeScript reached through `node_modules`. The banner defines `require`, which an ES
 * module lacks and esbuild leaves in the calls it cannot rewrite.
 */
async function bundleRoute(route: (typeof ROUTES)[number]): Promise<void> {
  const entry = path.join(REPO_ROOT, route.entry);
  const outfile = path.join(REPO_ROOT, route.outfile);
  checkRootResolution(outfile);
  const result = await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: `node${NODE_MAJOR}`,
    banner: { js: REQUIRE_SHIM },
    minify: false,
    metafile: true,
    logLevel: 'warning',
  });
  const bytes = Object.values(result.metafile.outputs).reduce((total, out) => total + out.bytes, 0);
  console.log(
    `Bundled ${route.entry} into ${route.outfile}, self-contained. ` +
      `${(bytes / BYTES_PER_KIB).toFixed(0)} KiB, targeting node${NODE_MAJOR}.`,
  );
}

for (const route of ROUTES) {
  await bundleRoute(route);
}

console.log(`Wrote the public pages: ${(await writeSite()).join(', ')}.`);
