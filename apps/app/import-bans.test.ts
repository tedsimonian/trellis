import path from 'node:path';

import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

/**
 * The two import bans the phone app is held up by, linted through the real
 * configuration.
 *
 * Both have the same shape and both exist for the same reason: where the design
 * system settles a question once, the answer is reached by writing the import
 * every other surface already writes rather than by somebody remembering. One
 * is the focus ring and the other is what a width means.
 *
 * This suite lints probes through the repository's real configuration rather
 * than asserting that the configuration says the right thing, which is the same
 * shape as `app-globals.test.ts` and for the same reason.
 */

/**
 * The gate that makes the focus ring the default rather than something to
 * remember.
 *
 * The design-system audit of 2026-08-10 found no control in this app carrying a
 * focus treatment. `src/ui/pressable.tsx` is that treatment, and one shared
 * treatment is only worth having if every control really is it: a control that
 * has to opt in is a control somebody will draw without one.
 *
 * So React Native's own `Pressable` is refused everywhere in app source, and the
 * app's own is the only one there is to import. That rule is what covers the
 * controls `src/ui/pressable.test.tsx` cannot mount, which are the four tab bar
 * destinations, the three You rows, the sign-out control and the Garden tab's
 * way back up: each needs a navigator or a session to exist, and each is drawn
 * by the same component every mounted control is.
 */

/**
 * The gate that keeps one answer to what a width means.
 *
 * `screens-at-every-width.html` settles it once: the block that carries the
 * reading column caps at 412 and centres, and the three readings a surface is
 * allowed to ask for are in `src/layout/use-width.ts`. A surface that read the
 * window for itself would be deciding what its own width means, which is how
 * the space carousel came to draw a 163dp card on an unfolded panel.
 */

/** Where `eslint.config.mjs` lives, which is two levels above `apps/app`. */
const REPO_ROOT = path.join(import.meta.dirname, '..', '..');

/** A path inside the app's own source, which is where controls are drawn. */
const CONTROL_FILE = path.join(REPO_ROOT, 'apps/app/src/ui/control-probe.tsx');

/** The one file allowed to reach for React Native's own `Pressable`, because it wraps it. */
const WRAPPER_FILE = path.join(REPO_ROOT, 'apps/app/src/ui/pressable.tsx');

/** The one file allowed to read the window, because it turns it into the three readings. */
const WIDTH_FILE = path.join(REPO_ROOT, 'apps/app/src/layout/use-width.ts');

/** The build-time half of the same app, which draws nothing and is not covered. */
const BUILD_FILE = path.join(REPO_ROOT, 'apps/app/scripts/control-probe.ts');

/**
 * The repository configuration, with the type-aware rules switched off.
 *
 * They need a TypeScript program and these snippets are not on disk. Turning
 * them off costs nothing: `no-restricted-imports` reads the import specifier,
 * and nothing about that needs a type.
 */
const eslint = new ESLint({
  cwd: REPO_ROOT,
  overrideConfig: [{ files: ['**/*.ts', '**/*.tsx'], ...tseslint.configs.disableTypeChecked }],
});

/**
 * Lints a snippet as if it were the given file and returns what the import ban
 * refused.
 *
 * @param code - The snippet to lint.
 * @param filePath - The absolute path whose configuration should apply.
 * @returns Every message `no-restricted-imports` reported, in source order.
 */
async function refusedImports(code: string, filePath: string): Promise<readonly string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'no-restricted-imports')
    .map((message) => message.message);
}

/** What a file that draws a control with React Native's own `Pressable` looks like. */
const PLATFORM_IMPORT = "import { Pressable, Text, View } from 'react-native';\n";

describe('the Pressable a control may be drawn with', () => {
  it('refuses React Native’s own, which carries no focus treatment', async () => {
    const messages = await refusedImports(PLATFORM_IMPORT, CONTROL_FILE);

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('ui/pressable');
  });

  it('leaves the rest of React Native alone', async () => {
    const messages = await refusedImports(
      "import { StyleSheet, Text, View } from 'react-native';\n",
      CONTROL_FILE,
    );

    expect(messages).toStrictEqual([]);
  });

  it('accepts the app’s own, which is the whole point of the rule', async () => {
    const messages = await refusedImports(
      "import { Pressable } from './pressable';\n",
      CONTROL_FILE,
    );

    expect(messages).toStrictEqual([]);
  });

  it('lets the wrapper reach for the one it wraps', async () => {
    const messages = await refusedImports(PLATFORM_IMPORT, WRAPPER_FILE);

    expect(messages).toStrictEqual([]);
  });

  it('says nothing about the build-time half of the app, which draws nothing', async () => {
    const messages = await refusedImports(PLATFORM_IMPORT, BUILD_FILE);

    expect(messages).toStrictEqual([]);
  });
});

/** What a surface that reads the window for itself looks like. */
const WINDOW_IMPORT = "import { StyleSheet, useWindowDimensions } from 'react-native';\n";

describe('the width a surface may read', () => {
  it('refuses the window itself, which is a surface deciding what its width means', async () => {
    const messages = await refusedImports(WINDOW_IMPORT, CONTROL_FILE);

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('layout/use-width');
  });

  it('accepts the four readings the layout module answers with', async () => {
    const messages = await refusedImports(
      "import { useContainerWidth, useNavigationRail, useRailInset, useSceneWidth } from '../layout/use-width';\n",
      CONTROL_FILE,
    );

    expect(messages).toStrictEqual([]);
  });

  it('lets the layout module read the window, which is the whole of its job', async () => {
    const messages = await refusedImports(WINDOW_IMPORT, WIDTH_FILE);

    expect(messages).toStrictEqual([]);
  });

  it('still refuses an unringed control in that same module', async () => {
    const messages = await refusedImports(PLATFORM_IMPORT, WIDTH_FILE);

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('ui/pressable');
  });
});
