import { readFileSync } from 'node:fs';
import path from 'node:path';

import { transformSync } from '@babel/core';
import babelPresetExpo from 'expo/internal/babel-preset';
import { describe, expect, it } from 'vitest';

/**
 * The check that the entry really loads the app on demand.
 *
 * `index.ts` catches whatever throws while the app is being loaded, and that
 * guard is worth nothing unless the load happens inside it. A static `import`
 * cannot: ECMAScript evaluates every imported module before the first statement
 * of the importing one, and both bundlers this app passes through keep that
 * hoisting rather than losing it. So the entry uses a `require`, which is a
 * statement and stays where it is written, and this suite is what stops the
 * next person tidying it back into an import.
 *
 * **The control is the half that makes it a measurement.** Asserting only that
 * the real entry keeps its load inside the function would pass just as happily
 * against a transform that hoisted nothing at all. So the same transform is fed
 * a probe written the tidy way, and the assertion is that the probe's load is
 * hoisted above the `try` while the entry's is not.
 *
 * It is run twice, once for each shape Metro can be in. Expo resolves this
 * project's transform options to `experimentalImportSupport: true`, which sets
 * the `supportsStaticESM` caller flag and leaves the `import` for Metro's own
 * `import-export-plugin` to hoist later; without it `babel-preset-expo` rewrites
 * the import to a `require` at module scope itself. The two roads produce
 * different output and reach the same place, and only the `require` survives
 * either.
 *
 * The preset is loaded through `expo/internal/babel-preset` for the reason
 * `react-compiler.test.ts` gives: it is the entry `@expo/metro-config` loads
 * when a project has no `babel.config.js`, and this project deliberately has
 * none.
 */

/** The entry itself, which is what is really under test. */
const ENTRY = path.join(import.meta.dirname, 'index.ts');

/** The module the entry must not load until it is inside the guard. */
const THE_APP = './src/app';

/** The function the entry does its loading inside. */
const LOADER = 'loadTheApp';

/**
 * The tidy way of writing the same entry, which is what this proves is unsafe.
 *
 * The `try` is here rather than in a module the probe imports, so that one
 * transform shows both the import and the guard and the order between them is
 * readable off the output.
 */
const HOISTED_PROBE = [
  `import App from '${THE_APP}';`,
  '',
  'export function loadTheApp() {',
  '  try {',
  '    return App;',
  '  } catch {',
  '    return null;',
  '  }',
  '}',
  '',
].join('\n');

/** Whether Metro is asked to leave `import` alone and hoist it itself. */
const IMPORT_SUPPORT = [true, false];

/**
 * Runs a source through the preset Metro loads, with the caller Expo builds.
 *
 * @param source - What to transform.
 * @param filename - The path to transform it as, which decides how it is parsed.
 * @param supportsStaticESM - Whether Metro will hoist the imports itself.
 * @returns The transformed source.
 */
function transform(source: string, filename: string, supportsStaticESM: boolean): string {
  const result = transformSync(source, {
    filename,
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
      supportsStaticESM,
    },
  });
  return result?.code ?? '';
}

describe.each(IMPORT_SUPPORT)('with supportsStaticESM %s', (supportsStaticESM) => {
  it('hoists a static import above the guard, which is why the entry cannot use one', () => {
    const compiled = transform(
      HOISTED_PROBE,
      path.join(import.meta.dirname, 'src', 'hoisted-probe.ts'),
      supportsStaticESM,
    );

    expect(compiled).toContain(THE_APP);
    expect(compiled.indexOf(THE_APP)).toBeLessThan(compiled.indexOf('try'));
  });

  it('leaves the entry loading the app inside the function that guards it', () => {
    const compiled = transform(readFileSync(ENTRY, 'utf8'), ENTRY, supportsStaticESM);

    expect(compiled).toContain(THE_APP);
    expect(compiled.indexOf(THE_APP)).toBeGreaterThan(compiled.indexOf(LOADER));
  });
});
