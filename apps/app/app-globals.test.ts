import path from 'node:path';

import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

/**
 * The probe from finding 5 of the code-practices audit of 2026-08-10, kept as a
 * check.
 *
 * The app runs on Hermes. It is neither a browser nor Node, so `localStorage`,
 * `document`, `window`, `Buffer`, `process` and `__dirname` all crash on the
 * device. Every one of them typechecked and linted clean in app source until
 * this configuration split the globals, because the app's TypeScript program
 * inherits the DOM library from `expo/tsconfig.base` and carries Node's types
 * for the build-time files that share the program.
 *
 * TypeScript still accepts all six. ESLint is what refuses them now, so this
 * suite lints the probe through the repository's real configuration rather than
 * asserting that the configuration says the right thing.
 */

/** Where `eslint.config.mjs` lives, which is two levels above `apps/app`. */
const REPO_ROOT = path.join(import.meta.dirname, '..', '..');

/**
 * A path inside the app's own source, which is what Metro bundles onto the
 * device. No file is written: ESLint is given the text and told which
 * configuration to resolve for it.
 */
const DEVICE_FILE = path.join(REPO_ROOT, 'apps/app/src/globals-probe.ts');

/**
 * A path in the build-time half of the same app, which genuinely runs in Node
 * and has to keep Node's globals.
 */
const BUILD_FILE = path.join(REPO_ROOT, 'apps/app/scripts/globals-probe.ts');

/**
 * The repository configuration, with the type-aware rules switched off.
 *
 * They need a TypeScript program, and these snippets are not on disk. Turning
 * them off costs nothing here: `no-undef` is a scope rule, and scope is the
 * whole subject of this suite.
 */
const eslint = new ESLint({
  cwd: REPO_ROOT,
  overrideConfig: [{ files: ['**/*.ts', '**/*.tsx'], ...tseslint.configs.disableTypeChecked }],
});

/**
 * Lints a snippet as if it were the given file and returns the names
 * `no-undef` refused.
 *
 * @param code - The snippet to lint.
 * @param filePath - The absolute path whose configuration should apply.
 * @returns Every undefined name reported, in source order.
 */
async function undefinedNames(code: string, filePath: string): Promise<readonly string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'no-undef')
    .map((message) => message.message);
}

describe('the globals the phone app may name', () => {
  it('refuses the browser globals that do not exist on the device', async () => {
    const messages = await undefinedNames(
      [
        'export function probe(): void {',
        "  localStorage.setItem('a', 'b');",
        "  document.title = 'x';",
        "  window.alert('hi');",
        '}',
        '',
      ].join('\n'),
      DEVICE_FILE,
    );

    expect(messages).toStrictEqual([
      "'localStorage' is not defined.",
      "'document' is not defined.",
      "'window' is not defined.",
    ]);
  });

  it('refuses the Node globals that do not exist on the device', async () => {
    const messages = await undefinedNames(
      [
        'export function probe(): void {',
        "  console.log(Buffer.from('x'), process.env.HOME, __dirname);",
        '}',
        '',
      ].join('\n'),
      DEVICE_FILE,
    );

    expect(messages).toStrictEqual([
      "'Buffer' is not defined.",
      "'process' is not defined.",
      "'__dirname' is not defined.",
    ]);
  });

  it('accepts what React Native really provides', async () => {
    const messages = await undefinedNames(
      [
        'export async function probe(): Promise<void> {',
        '  if (__DEV__) console.log(Intl.DateTimeFormat().resolvedOptions());',
        "  await fetch(new URL('https://example.test').toString(), {",
        '    signal: AbortSignal.timeout(0),',
        '  });',
        '  setTimeout(() => undefined, 0);',
        '}',
        '',
      ].join('\n'),
      DEVICE_FILE,
    );

    expect(messages).toStrictEqual([]);
  });

  it('keeps the Node globals where the app really runs in Node', async () => {
    const messages = await undefinedNames(
      [
        'export function probe(): void {',
        '  console.log(process.env.HOME, __dirname);',
        '}',
        '',
      ].join('\n'),
      BUILD_FILE,
    );

    expect(messages).toStrictEqual([]);
  });
});
