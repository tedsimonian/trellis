// Metro, plus a resolver that maps a workspace package's `.js` import to its `.ts` file: decisions/0068.

const fs = require('node:fs');
const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');

/** The extension a workspace package writes, and the one it means. */
const WRITTEN_EXTENSION = '.js';
const SOURCE_EXTENSION = '.ts';

/**
 * Answers the extensionless request for a relative `.js` import whose `.ts` file exists, or null to
 * leave the request alone. Workspace packages are written for Node's ESM resolver, which wants the
 * `.js`, and Metro cannot find the `.ts` file behind it.
 */
function typescriptRequest(moduleName, originModulePath) {
  if (!moduleName.startsWith('.') || !moduleName.endsWith(WRITTEN_EXTENSION)) return null;
  const withoutExtension = moduleName.slice(0, -WRITTEN_EXTENSION.length);
  const candidate = path.resolve(
    path.dirname(originModulePath),
    `${withoutExtension}${SOURCE_EXTENSION}`,
  );
  return fs.existsSync(candidate) ? withoutExtension : null;
}

const config = getDefaultConfig(__dirname);

// Calls `context.resolveRequest`; `config.resolver.resolveRequest` is the hook being installed.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const rewritten = typescriptRequest(moduleName, context.originModulePath);
  return context.resolveRequest(context, rewritten ?? moduleName, platform);
};

module.exports = config;
