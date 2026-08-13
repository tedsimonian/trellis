import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { REPO_ROOT } from '@trellis/config';
import { build } from 'esbuild';

/**
 * Packages the serverless entry into one self-contained JavaScript file.
 *
 * Every workspace package here declares `"exports": { ".": "./src/index.ts" }`,
 * which is what lets Metro and `tsx` read the source directly and is the reason
 * this repository has no build step. Vercel's Node builder compiles the entry
 * it is given and rewrites that file's relative imports, but it does not compile
 * TypeScript reached through `node_modules`, so a deployed function was left
 * importing `@trellis/agent/src/index.ts` and exited before the handler ran.
 *
 * One bundler invocation at the one Node consumer fixes that without asking the
 * other twenty-three packages to grow a build. Nothing else in the repository
 * changes shape: the phone still bundles through Metro, and `pnpm engine:dev`
 * and `pnpm engine:pass` still run the same source through `tsx`.
 *
 * The bundle is self-contained rather than externalising the npm dependencies,
 * because externals would have to resolve from the emitted file's directory and
 * a workspace package's own dependencies are not installed there. Splitting the
 * difference, externalising the entry's direct dependencies and bundling the
 * transitive ones, would be a rule nobody could state.
 */

/** What is bundled: the handler, and every workspace package it reaches. */
const ENTRY = path.join(REPO_ROOT, 'apps/engine/src/handler.ts');

/**
 * Where the bundle is written, which is the route Vercel serves.
 *
 * `api/inngest.js` rather than a directory of this script's choosing because
 * Vercel's zero-configuration builder takes each file under `api/` as one
 * function, and `vercel.json` names this path for its duration and its included
 * files.
 */
const OUTFILE = path.join(REPO_ROOT, 'apps/engine/api/inngest.js');

/**
 * The module whose repository-root resolution the bundle inherits.
 *
 * `@trellis/config` resolves the repository root by counting directories up
 * from its own file, and bundling inlines that count into whatever file esbuild
 * emits. So the bundle has to sit as far below the root as this module does, or
 * every path derived from that root moves with it. `data/models` is the one the
 * deployed function actually reads, through `@trellis/agent`, and a wrong path
 * there would fail a scheduled pass rather than the route this build is fixing.
 */
const ROOT_ANCHOR = fileURLToPath(import.meta.resolve('@trellis/config'));

/**
 * The oldest Node the bundle has to run on.
 *
 * The repository's own `engines.node` floor, which is below the 24.x the Vercel
 * project runs, so a bundle valid here is valid there and stays valid if the
 * platform's default moves back.
 */
const NODE_TARGET = 'node22';

/**
 * The shim a bundled CommonJS dependency needs under ESM output.
 *
 * `require` is not defined in an ES module, and several packages in this tree
 * still reach for it at run time. esbuild rewrites the static calls it can see
 * and leaves the rest, so the standard `createRequire` banner is what keeps
 * those working.
 */
const REQUIRE_SHIM = [
  "import { createRequire as __createRequire } from 'node:module';",
  'const require = __createRequire(import.meta.url);',
].join('\n');

/**
 * How many directories below the repository root a file sits.
 *
 * @param target - An absolute path to a file.
 * @returns The number of path segments between the root and the file's directory.
 */
function depthBelowRoot(target: string): number {
  return path.relative(REPO_ROOT, path.dirname(target)).split(path.sep).length;
}

/**
 * Refuses an output path that would move the repository root the bundle resolves.
 *
 * @throws {Error} When the bundle would not sit where `@trellis/config` expects.
 */
function checkRootResolution(): void {
  const anchor = depthBelowRoot(ROOT_ANCHOR);
  const emitted = depthBelowRoot(OUTFILE);
  if (anchor === emitted) return;
  throw new Error(
    `The bundle would be written ${emitted} directories below the repository root and @trellis/config resolves that root from ${anchor}. ` +
      'Every path the deployed function derives from the root, data/models among them, would move with it. ' +
      'Move the output back or change how the root is resolved; do not adjust one of the two on its own.',
  );
}

checkRootResolution();

const result = await build({
  entryPoints: [ENTRY],
  outfile: OUTFILE,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: NODE_TARGET,
  banner: { js: REQUIRE_SHIM },
  // Unminified on purpose. The runtime log is the only debugger this service
  // has once it is deployed, and a readable stack trace there is worth more
  // than the milliseconds minification would take off a cold start.
  minify: false,
  metafile: true,
  logLevel: 'info',
});

/** Bytes in a kibibyte, so the build log reports a size a person can read. */
const BYTES_PER_KIB = 1024;

const bytes = Object.values(result.metafile.outputs).reduce((total, out) => total + out.bytes, 0);
console.log(`Bundled ${path.relative(REPO_ROOT, ENTRY)} into ${path.relative(REPO_ROOT, OUTFILE)}`);
console.log(`${(bytes / BYTES_PER_KIB).toFixed(0)} KiB, self-contained, targeting ${NODE_TARGET}.`);
