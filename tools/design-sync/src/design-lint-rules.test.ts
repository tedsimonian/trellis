import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * The rules the repository configuration loads for `apps/app/**\/*.tsx`.
 *
 * Read off disk rather than restated, so this suite tests the selectors that
 * actually run. `eslint.config.mjs` imports the same file.
 */
const RULES_PATH = path.join(REPO_ROOT, 'tools/design-sync/eslint-design-rules.json');

/** A `no-restricted-syntax` entry: the shape it may not take, and why. */
interface RestrictedSyntax {
  readonly selector: string;
  readonly message: string;
}

/**
 * Lints a snippet with the design rules alone.
 *
 * Type information is not needed, because every one of these is a syntax
 * selector, and leaving it out keeps the suite independent of which files
 * happen to be in the phone app's TypeScript program.
 */
let lint: (code: string) => Promise<readonly string[]>;

beforeAll(async () => {
  const rules = JSON.parse(await readFile(RULES_PATH, 'utf8')) as readonly RestrictedSyntax[];
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: {
      files: ['**/*.tsx'],
      languageOptions: {
        parser: tseslint.parser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
      rules: { 'no-restricted-syntax': ['error', ...rules] },
    },
  });

  lint = async (code: string) => {
    const [result] = await eslint.lintText(code, { filePath: 'apps/app/src/probe.tsx' });
    return (result?.messages ?? []).map((message) => message.message);
  };
});

describe('the design-token lint rules', () => {
  it('catches the hardcoded green the app shipped with', async () => {
    const messages = await lint(
      "const styles = StyleSheet.create({ button: { borderColor: '#2f6f3e' } });\n",
    );

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('hex colour');
  });

  it('catches a colour typed into an inline style, which is the way around a StyleSheet rule', async () => {
    const messages = await lint(
      "export const Row = () => <View style={{ backgroundColor: '#fff' }} />;\n",
    );

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('hex colour');
  });

  it('catches an off-scale type size', async () => {
    const messages = await lint(
      'const styles = StyleSheet.create({ heading: { fontSize: 24, fontWeight: "600" } });\n',
    );

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('Every size a user sees');
  });

  it('catches the touch target that was under the floor', async () => {
    const messages = await lint(
      'const styles = StyleSheet.create({ button: { minHeight: 35 } });\n',
    );

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('48dp floor');
  });

  it('catches a radius worked out by arithmetic, which is how the off-scale one arrived', async () => {
    const messages = await lint(
      'const styles = StyleSheet.create({ button: { borderRadius: SPACING / 2 } });\n',
    );

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('arithmetic');
  });

  it('passes the same styles written from the tokens', async () => {
    const messages = await lint(
      [
        'const styles = StyleSheet.create({',
        '  button: {',
        "    borderColor: color('action.outline', scheme),",
        '    borderRadius: tokens.radius.md,',
        '    minHeight: tokens.touch.control,',
        '    padding: tokens.space.md,',
        '  },',
        "  heading: { ...textStyle('titleLarge'), color: color('text.primary', scheme) },",
        '});',
        '',
      ].join('\n'),
    );

    expect(messages).toStrictEqual([]);
  });
});
