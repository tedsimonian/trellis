import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { transformSync } from '@babel/core';
import babelPresetExpo from 'expo/internal/babel-preset';
import { afterEach, describe, expect, it } from 'vitest';

import appConfig from './app.config.ts';

/**
 * The check that the React Compiler is really running rather than merely
 * configured.
 *
 * `experiments.reactCompiler` is the whole switch, and everything downstream of
 * it belongs to Expo: the flag becomes a Metro transform option, that becomes
 * the `supportsReactCompiler` Babel caller flag, and `babel-preset-expo` reads
 * the caller and adds `babel-plugin-react-compiler`. A configuration that looks
 * right and quietly does nothing is the failure this suite exists to catch, so
 * it asserts what the toolchain produces rather than what the configuration
 * says, the same way `app-globals.test.ts` lints a probe rather than reading the
 * ESLint configuration.
 *
 * The preset is loaded through `expo/internal/babel-preset`, which is the entry
 * `@expo/metro-config` itself loads when a project has no `babel.config.js`, and
 * this project deliberately has none. Expo marks that path internal; taking it
 * anyway is what makes this suite honest, because a test that compiled through
 * some other copy of the preset could pass while the bundle went uncompiled.
 */

/** Where `apps/app` sits inside a fake repository, so `build-env`'s `../..` walk lands on the root. */
const APP_DIR_FROM_ROOT = path.join('apps', 'app');

/**
 * The smallest environment `app.config.ts` will return a configuration for.
 *
 * The values are shaped rather than real. `env-contract.ts` checks the shape of
 * each one, and nothing here connects to anything.
 */
const MINIMAL_ENV = [
  'EXPO_PUBLIC_SUPABASE_URL=https://example-compiler-probe.supabase.co',
  'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_notarealcompilerprobekey',
  'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1-compiler-probe.apps.googleusercontent.com',
  '',
].join('\n');

/**
 * A component with something worth memoising in it.
 *
 * A component rather than a bare function because the compiler rewrites what it
 * can tell is React, and JSX is the plainest evidence there is. The `map` is the
 * work: uncompiled it allocates on every render, and compiled it is cached
 * against `items`.
 */
const PROBE_SOURCE = [
  'export function Names({ items }) {',
  '  return <ul>{items.map((item) => <li key={item.id}>{item.name}</li>)}</ul>;',
  '}',
  '',
].join('\n');

/**
 * What the compiler leaves behind in every function it rewrites: the import of
 * its own cache helper.
 *
 * Matching on the module rather than on the emitted variable names, because the
 * names are the compiler's business and change between its releases. Whether it
 * reached for the cache at all does not.
 */
const COMPILER_RUNTIME_MODULE = 'react/compiler-runtime';

/** Temporary repositories built by the tests, removed afterwards. */
const created: string[] = [];

/**
 * Builds a throwaway repository whose root holds a usable `.env`.
 *
 * `app.config.ts` refuses to return a configuration without one, and the real
 * `.env` is not in git, so the test brings its own rather than depending on the
 * machine it runs on.
 *
 * @returns The `apps/app` directory inside it, which is what Expo passes as the
 *   project root.
 */
function repositoryWithEnv(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'trellis-react-compiler-'));
  created.push(root);
  const appDir = path.join(root, APP_DIR_FROM_ROOT);
  mkdirSync(appDir, { recursive: true });
  writeFileSync(path.join(root, '.env'), MINIMAL_ENV, 'utf8');
  return appDir;
}

/**
 * Whether the app's own configuration asks for the compiler.
 *
 * @returns The flag as `app.config.ts` resolves it.
 */
function configuredForCompiler(): boolean | undefined {
  const config = appConfig({
    projectRoot: repositoryWithEnv(),
    staticConfigPath: null,
    packageJsonPath: null,
    config: {},
  });
  return config.experiments?.reactCompiler;
}

/**
 * Runs the probe through the preset Metro loads, with the caller Expo builds.
 *
 * The caller fields are the ones `@expo/metro-config` sets for a device bundle:
 * Metro, Android, Hermes, not a node module, and the compiler flag under test.
 * A real path under `src/` is named because the preset skips `node_modules`,
 * and the extension is what tells it to read JSX.
 *
 * @param reactCompiler - What Expo's `experiments.reactCompiler` came to.
 * @returns The transformed source.
 */
function compileProbe(reactCompiler: boolean | undefined): string {
  const result = transformSync(PROBE_SOURCE, {
    filename: path.join(import.meta.dirname, 'src', 'react-compiler-probe.tsx'),
    babelrc: false,
    configFile: false,
    presets: [babelPresetExpo],
    caller: {
      name: 'metro',
      bundler: 'metro',
      platform: 'android',
      engine: 'hermes',
      isDev: false,
      isNodeModule: false,
      supportsReactCompiler: reactCompiler,
    },
  });
  return result?.code ?? '';
}

afterEach(() => {
  for (const root of created.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('the React Compiler', () => {
  it('is what the app configuration asks for', () => {
    expect(configuredForCompiler()).toBe(true);
  });

  it('rewrites the app source, given what that configuration comes to', () => {
    expect(compileProbe(configuredForCompiler())).toContain(COMPILER_RUNTIME_MODULE);
  });

  it('leaves the same source alone without it, so the flag is what did the work', () => {
    expect(compileProbe(false)).not.toContain(COMPILER_RUNTIME_MODULE);
  });
});
