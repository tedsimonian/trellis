// Metro, plus a resolver that maps a workspace package's `.js` import to its `.ts` file: decisions/0068.

const fs = require('node:fs');
const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');

/** The extension a workspace package writes, and the one it means. */
const WRITTEN = '.js';
const MEANT = '.ts';

function typescriptRequest(moduleName, originModulePath) {
  if (!moduleName.startsWith('.') || !moduleName.endsWith(WRITTEN)) return null;
  const withoutExtension = moduleName.slice(0, -WRITTEN.length);
  const candidate = path.resolve(path.dirname(originModulePath), `${withoutExtension}${MEANT}`);
  return fs.existsSync(candidate) ? withoutExtension : null;
}

const config = getDefaultConfig(__dirname);

// Calls `context.resolveRequest`; `config.resolver.resolveRequest` is the hook being installed.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const rewritten = typescriptRequest(moduleName, context.originModulePath);
  return context.resolveRequest(context, rewritten ?? moduleName, platform);
};

module.exports = config;
