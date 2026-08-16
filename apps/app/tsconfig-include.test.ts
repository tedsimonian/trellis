import { readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * The gate on the one `include` entry that makes this file rewrite itself.
 *
 * `apps/app/tsconfig.json` carries the reasoning for every option it overrides,
 * in comments, and that reasoning is the reason the file is worth reading at
 * all. Expo deletes all of it the moment it has cause to write the file, because
 * `@expo/json-file` reformats what it writes and JSON has no comments.
 *
 * The cause is narrow and it is the whole of this test. Typed routes are off, so
 * `startTypescriptTypeGenerationAsync` in `@expo/cli` calls
 * `forceRemovalTSConfig`, which strips `expo-env.d.ts` and `.expo/types/**` out
 * of `include` and writes the result. It writes only when it has something to
 * remove, so a file naming neither is left alone; a file naming either goes
 * dirty on every dev-server start and stays dirty.
 *
 * That is not cosmetic. A local clone was unable to fast-forward for six days
 * because this one file was always modified, and two pieces of work were built
 * against stale refs read out of it.
 *
 * The file is read off disk and parsed the way `tsc` parses it, so the test
 * covers what ships rather than a copy of it.
 */

/**
 * The two names Expo removes from `include` when typed routes are off.
 *
 * Read from `forceRemovalTSConfig` in
 * `@expo/cli/build/src/start/server/type-generation/tsconfig.js`, which filters
 * exactly these two and writes the file when either was there.
 */
const NAMES_EXPO_STRIPS = ['expo-env.d.ts', '.expo/types/**/*.ts'] as const;

const TSCONFIG_PATH = path.join(import.meta.dirname, 'tsconfig.json');

/**
 * Reads the app's `tsconfig.json` as `tsc` reads it, comments and all.
 *
 * @returns The parsed configuration object.
 */
function readTSConfig(): Record<string, unknown> {
  const text = readFileSync(TSCONFIG_PATH, 'utf8');
  const parsed = ts.parseConfigFileTextToJson(TSCONFIG_PATH, text);
  expect(parsed.error).toBeUndefined();
  // `parseConfigFileTextToJson` types its `config` half `any`, so the shape is
  // stated here rather than destructured out untyped.
  return (parsed.config ?? {}) as Record<string, unknown>;
}

describe("the app's tsconfig", () => {
  it('names neither file Expo strips out of include', () => {
    const include = readTSConfig()['include'];
    expect(Array.isArray(include)).toBe(true);
    for (const name of NAMES_EXPO_STRIPS) {
      expect(include).not.toContain(name);
    }
  });

  it('still keeps its reasoning, which is what a write would delete', () => {
    expect(readFileSync(TSCONFIG_PATH, 'utf8')).toContain('//');
  });
});
