// Metro, with one addition: it may resolve the workspace's TypeScript.
//
// Everything else about this monorepo Expo already handles. `getDefaultConfig`
// discovers every workspace package and watches it, and it resolves the pnpm
// symlinks, so nothing here repeats that.
//
// The addition exists because the two halves of this repository resolve modules
// differently, which AGENTS.md states as a rule. Every package outside this app
// is written for Node's ESM resolver, so a local import inside it carries the
// `.js` extension the standard requires even though the file on disk is `.ts`.
// TypeScript understands that substitution and Metro does not, so importing
// `@trellis/domain` from a screen failed on `./generated/enums.js` until this
// resolver existed.
//
// A rewrite happens only when the `.ts` file it would point at is actually
// there, which is what keeps a published package's real `.js` file resolving to
// itself.

const fs = require('node:fs');
const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');

/** The extension a workspace package writes, and the one it means. */
const WRITTEN = '.js';
const MEANT = '.ts';

/**
 * The environment variable that turns the visual harness's fixtures on.
 *
 * Set by `tools/visual-harness` when it starts the dev server and by nothing
 * else. No app script sets it, no EAS profile sets it, and CI does not, so a
 * shipped bundle never reaches a `.harness.ts` file. It exists because the
 * garden the app opens on is fixed at build time, which leaves two of the three
 * garden surfaces unreachable and therefore unphotographable; see
 * `src/garden/harness-garden.ts`.
 */
const HARNESS_FLAG = 'TRELLIS_VISUAL_HARNESS';

/**
 * The extensions a stand-in can replace.
 *
 * Two, because a stand-in for a module that draws something has to draw it too:
 * `use-season.tsx` is replaced by `use-season.harness.tsx`, and a stand-in that
 * had to be plain TypeScript would have to write its JSX by hand.
 */
const STAND_IN_EXTENSIONS = ['.ts', '.tsx'];

/**
 * The file that stands in for this one, where the harness wrote one.
 *
 * @param {string} resolvedPath - The file Metro's own resolver landed on.
 * @returns {string | null} That file, or null when there is none.
 */
function standInBeside(resolvedPath) {
  const extension = STAND_IN_EXTENSIONS.find((candidate) => resolvedPath.endsWith(candidate));
  if (extension === undefined) return null;
  const sibling = `${resolvedPath.slice(0, -extension.length)}.harness${extension}`;
  return fs.existsSync(sibling) ? sibling : null;
}

/**
 * Whether a request named the file it wants rather than leaving the extension off.
 *
 * That is how a stand-in reaches the module it stands in for, and it is the
 * whole of the rule: `./use-season` may be redirected, `./use-season.tsx` never
 * is. Every other import in this app is extensionless, which `eslint.config.mjs`
 * enforces and exempts the stand-ins from.
 *
 * **The rule is written against the request and not against the origin, and
 * that is load bearing.** Metro caches a resolution under the *directory* of the
 * file that asked, not the file itself: `originKey = path.dirname(originModulePath)`
 * in `metro/src/node-haste/DependencyGraph.js`. So `src/app.tsx` asking for
 * `./use-season` and `src/use-season.harness.tsx` asking for the same string
 * share one cache entry. The app resolved first, the redirect was cached against
 * the directory, and the stand-in then inherited a redirect to itself: the
 * bundle held `src/use-season.harness.tsx` importing its own module id, the real
 * module was not in the bundle at all, and the app died at load with
 * `Maximum call stack size exceeded` and drew nothing. Measured 2026-08-12.
 *
 * An origin guard cannot fix that, because on a cache hit this resolver is never
 * called. A different request string is the fix, because the request is part of
 * the cache key.
 *
 * @param {string} moduleName - The request as the importing file wrote it.
 * @returns {boolean} Whether it carries its own extension.
 */
function namesItsOwnFile(moduleName) {
  return STAND_IN_EXTENSIONS.some((extension) => moduleName.endsWith(extension));
}

/**
 * The harness's stand-in for a module, when there is one and it is wanted.
 *
 * A file `x.ts` is replaced by `x.harness.ts` beside it, unless the request
 * named `x.ts` outright, which is how the stand-in reaches the module it
 * replaced rather than resolving to itself.
 *
 * @param {string} resolvedPath - The file Metro's own resolver landed on.
 * @param {string} moduleName - The request as the importing file wrote it.
 * @returns {string | null} The file to use instead, or null to keep this one.
 */
function harnessStandIn(resolvedPath, moduleName) {
  if (process.env[HARNESS_FLAG] !== '1' || namesItsOwnFile(moduleName)) return null;
  return standInBeside(resolvedPath);
}

/**
 * The extensionless form of a request, when the file it means is TypeScript.
 *
 * `originModulePath` is taken as always present because Metro's resolution
 * context declares it so, and a relative request could not be resolved without
 * it.
 *
 * @param {string} moduleName - The request as the importing file wrote it.
 * @param {string} originModulePath - The file that wrote it.
 * @returns {string | null} The request to resolve instead, or null to leave it alone.
 */
function typescriptRequest(moduleName, originModulePath) {
  if (!moduleName.startsWith('.') || !moduleName.endsWith(WRITTEN)) return null;
  const withoutExtension = moduleName.slice(0, -WRITTEN.length);
  const candidate = path.resolve(path.dirname(originModulePath), `${withoutExtension}${MEANT}`);
  return fs.existsSync(candidate) ? withoutExtension : null;
}

const config = getDefaultConfig(__dirname);

// `context.resolveRequest` is Metro's own resolver, bound for exactly this
// purpose. Reading `config.resolver.resolveRequest` instead would read the hook
// being installed, which Expo leaves null.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const rewritten = typescriptRequest(moduleName, context.originModulePath);
  const resolution = context.resolveRequest(context, rewritten ?? moduleName, platform);
  if (resolution.type !== 'sourceFile') return resolution;
  const standIn = harnessStandIn(resolution.filePath, moduleName);
  return standIn === null ? resolution : { type: 'sourceFile', filePath: standIn };
};

module.exports = config;
