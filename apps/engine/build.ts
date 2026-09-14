import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { REPO_ROOT } from '@trellis/config';
import { build } from 'esbuild';

/**
 * Bundles the service's HTTP handlers for deployment.
 *
 * Every workspace package here points its `exports` at TypeScript source rather
 * than at built output, which is what lets Metro and `tsx` read the source
 * directly and is the reason this repository has no build step. Vercel's Node
 * builder compiles the entry it is given and rewrites that file's relative
 * imports, but it does not compile TypeScript reached through `node_modules`, so
 * a deployed function was left importing `@trellis/agent/src/index.ts` and
 * exited before the handler ran.
 *
 * One esbuild invocation at the one Node consumer resolves that, and nothing
 * else in the repository grows a build: the phone still bundles through Metro,
 * and `pnpm engine:dev` and `pnpm engine:pass` still run the same source through
 * `tsx`.
 *
 * The bundle is self-contained rather than externalising the npm dependencies.
 * An external has to resolve from the emitted file's directory, and a workspace
 * package's own dependencies are not installed there. Splitting the difference,
 * externalising the entry's direct dependencies and bundling the transitive
 * ones, would be a rule nobody could state.
 *
 * **Everything in `api/` is committed and is not this script's output.** Vercel
 * matches `api/` against the tree it cloned, before any build command runs, so a
 * generated entry there is a function the deployment never finds. Each committed
 * file is two lines and re-exports what this writes.
 *
 * There are two routes and they are bundled separately rather than as one entry
 * with two exports, because Vercel serves one function per file under `api/` and
 * a shared bundle would put the whole scheduler, its function list and every
 * package it reaches into the cold start of a route that deletes one record.
 */

/**
 * The routes Vercel serves, each with the file its own `api/` entry re-exports.
 *
 * The output paths are not free. `@trellis/config` resolves the repository root
 * by counting directories up from its own file, bundling inlines that count, and
 * the deployed function reads `data/models` off that root. Emitting a bundle at
 * another depth would move every path derived from it, which is what
 * `checkRootResolution` refuses.
 */
const ROUTES = [
  { entry: 'apps/engine/src/handler.ts', outfile: 'apps/engine/dist/inngest.js' },
  { entry: 'apps/engine/src/identity/handler.ts', outfile: 'apps/engine/dist/identity.js' },
] as const;

/**
 * The module whose repository-root resolution the bundle inherits.
 *
 * `@trellis/config` resolves the root by counting directories up from this file,
 * and bundling inlines that count into whatever esbuild emits, so the bundle has
 * to sit as far below the root as this module does.
 */
const ROOT_ANCHOR = fileURLToPath(import.meta.resolve('@trellis/config'));

/**
 * The major version of the Node running this build.
 *
 * Read off the running process rather than restated, because Vercel runs the
 * build on the project's own configured version, so a derived target cannot
 * drift from that setting the way a constant here would.
 */
const NODE_MAJOR = process.versions.node.split('.')[0] ?? '';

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

/** Bytes in a kibibyte, so the build log reports a size a person can read. */
const BYTES_PER_KIB = 1024;

/**
 * How many directories below the repository root a file sits.
 *
 * @param target - An absolute path to a file under the repository.
 * @returns The number of path segments between the root and the file's directory.
 */
function depthBelowRoot(target: string): number {
  return path.relative(REPO_ROOT, path.dirname(target)).split(path.sep).length;
}

/**
 * Refuses an output path that would move the repository root the bundle resolves.
 *
 * @param outfile - Where a bundle would be written.
 * @throws {Error} When the bundle would not sit where `@trellis/config` expects.
 */
function checkRootResolution(outfile: string): void {
  const anchor = depthBelowRoot(ROOT_ANCHOR);
  const emitted = depthBelowRoot(outfile);
  if (anchor === emitted) return;
  throw new Error(
    `The bundle would sit ${emitted} directories below the repository root and @trellis/config resolves that root from ${anchor}. ` +
      'Every path the deployed function derives from the root, data/models among them, would move with it. ' +
      'Put the bundle back at that depth, or change how the root is resolved; do not adjust one of the two on its own.',
  );
}

/**
 * Bundles one route and reports what it packaged.
 *
 * @param route - The entry to bundle and where it goes, both relative to the root.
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
    // Unminified on purpose. The runtime log is the only debugger this service
    // has once it is deployed, and a readable stack trace there is worth more
    // than the milliseconds minification would take off a cold start.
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
