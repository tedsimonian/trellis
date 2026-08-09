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
  return context.resolveRequest(context, rewritten ?? moduleName, platform);
};

module.exports = config;
