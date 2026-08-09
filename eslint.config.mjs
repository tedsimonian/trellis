import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import importX from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import NO_HARDCODED_DESIGN_VALUES from './tools/design-sync/eslint-design-rules.json' with { type: 'json' };

/**
 * Repository-wide ESLint configuration.
 *
 * Four rule sets here are architectural rather than stylistic and are the
 * reason this file is not just the recommended presets:
 *
 * 1. `import-x/extensions` enforces the `.js` extension on every local import,
 *    which the coding standards require for ESM resolution.
 * 2. `no-restricted-imports` inside `packages/task-engine` forbids every I/O
 *    module. Plan section 11.2 makes "the task engine has no I/O" a property of
 *    the dependency graph rather than of discipline, and this is the part of
 *    that guarantee a package boundary cannot express on its own.
 * 3. `no-restricted-syntax` inside the task-engine template catalogue forbids
 *    folk measures, per design system amendment A5. See the block below.
 * 4. The design-token rules in the phone app make "the design system is the
 *    source of truth for anything a user sees" a build failure rather than a
 *    standing instruction. They live in a JSON file so the same selectors that
 *    run here are the ones the test in `tools/design-sync` runs.
 */

/**
 * The wall-clock ban, kept as a value because `no-restricted-syntax` replaces
 * its whole option array per file rather than merging, so every file-scoped
 * block that adds a selector, the folk-measure one and the design-token one
 * alike, has to carry these forward itself.
 */
const NO_WALL_CLOCK = [
  {
    selector: "MemberExpression[object.name='Date'][property.name='now']",
    message:
      'The engine must take its clock as an input. Plan section 16.2: reading the wall clock inside the engine is what makes a season unreplayable. Accept a Clock or an ISO date instead.',
  },
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message:
      'The engine must take its clock as an input. Plan section 16.2: reading the wall clock inside the engine is what makes a season unreplayable. Accept a Clock or an ISO date instead.',
  },
];

/**
 * The folk-measure ban, over gardener-facing prose only.
 *
 * Design system amendment A5, hardened on 2026-08-09: every dimension the
 * product states is a number with a unit, because a coin, a mug and a hand span
 * are different sizes in different countries. The captain settled the same day
 * that A5 governs engine-authored strings and not only the design cards.
 *
 * The scope is two files on purpose. `packages/task-engine/src/templates.ts` is
 * the task catalogue and `packages/climate/src/frost-confidence.ts` carries the
 * one warning the product writes about a place rather than about a task.
 * Between them they are every string in TypeScript that a gardener reads. A
 * repository-wide word ban would fire on `prune.pinch`, which is an enum value,
 * and on every identifier that happens to contain `hand` or `can`.
 *
 * The other half of A5's surface is the curated crop records, whose prose sits
 * in YAML that ESLint never reads. That gate is the `prompt` field in
 * `packages/crop-schema/src/schema.ts`, and it runs on `pnpm crops:validate`.
 * Both gates read the same vocabulary file, so neither can drift.
 */
const FOLK_MEASURE_PATTERN = new RegExp(
  JSON.parse(
    readFileSync(join(import.meta.dirname, 'packages/crop-schema/src/folk-measures.json'), 'utf8'),
  ).patterns.join('|'),
  'iu',
).source;

const NO_FOLK_MEASURES = [
  {
    selector: `Literal[value=/${FOLK_MEASURE_PATTERN}/i]`,
    message:
      'Folk measure in gardener-facing prose. Design system amendment A5: state the dimension as a number with a unit, or offer banded choices or a photograph and state the precise number back. The vocabulary is packages/crop-schema/src/folk-measures.json.',
  },
  {
    selector: `TemplateElement[value.raw=/${FOLK_MEASURE_PATTERN}/i]`,
    message:
      'Folk measure in gardener-facing prose. Design system amendment A5: state the dimension as a number with a unit, or offer banded choices or a photograph and state the precise number back. The vocabulary is packages/crop-schema/src/folk-measures.json.',
  },
];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.turbo/**',
      'apps/curator/dist/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { ...globals.node },
    },
    plugins: { 'import-x': importX },
    rules: {
      'import-x/extensions': [
        'error',
        'ignorePackages',
        { js: 'always', jsx: 'always', ts: 'never', tsx: 'never' },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true, allowBoolean: true },
      ],
      'no-restricted-syntax': ['error', ...NO_WALL_CLOCK],
      eqeqeq: ['error', 'always'],
    },
  },
  {
    files: ['packages/task-engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['node:*', 'fs', 'path', 'http', 'https', 'child_process'],
              message:
                'packages/task-engine is a pure function of an assembled context (plan section 11.2). It may not perform I/O. Move the read into the caller and pass the value in.',
            },
          ],
        },
      ],
    },
  },
  {
    // The TypeScript that writes prose a gardener reads. See NO_FOLK_MEASURES
    // above. Add a file here the moment the product speaks from a new one.
    files: ['packages/task-engine/src/templates.ts', 'packages/climate/src/frost-confidence.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...NO_WALL_CLOCK, ...NO_FOLK_MEASURES],
    },
  },
  {
    // Tools, CLIs and the probe harness are the layer that is allowed to touch
    // the outside world, so the pure-engine rules do not apply to them.
    files: ['tools/**/*.ts', 'packages/*/src/cli.ts', 'packages/db/**/*.ts'],
    rules: {
      'no-console': 'off',
      'no-restricted-syntax': 'off',
    },
  },
  {
    // The phone app. Metro is a bundler, not Node: it resolves an extensionless
    // path itself, and React Native code omits the extension everywhere. The
    // `.js` rule above exists for Node's ESM resolver, which never sees this
    // code, so applying it here would be enforcing a constraint that does not
    // hold on this side of the boundary.
    files: ['apps/app/**/*.ts', 'apps/app/**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
    rules: {
      'import-x/extensions': ['error', 'never', { ignorePackages: true }],
    },
  },
  {
    // Anything a user sees. The design system is the source of truth for it,
    // and `packages/design-tokens` is that system in code, so a colour or a
    // size typed into a screen is a value nothing owns. The rules are in
    // `tools/design-sync/eslint-design-rules.json`, next to the generator that
    // produces the tokens they point at, and `tools/design-sync` tests them.
    //
    // `.tsx` only, on purpose: this is where drawn surfaces live. A screen that
    // needs a value the system does not define is a gap in the system, so it
    // gets taken back there rather than worked around here.
    files: ['apps/app/**/*.tsx'],
    rules: {
      'no-restricted-syntax': ['error', ...NO_WALL_CLOCK, ...NO_HARDCODED_DESIGN_VALUES],
    },
  },
  {
    // The exception inside that exception. Expo transpiles `app.config.ts` and
    // then hands its imports to Node, which resolves a path exactly as written,
    // so the two build-time modules at the root of the app must carry the
    // extension Node needs.
    files: ['apps/app/app.config.ts', 'apps/app/build-env.ts'],
    rules: {
      'import-x/extensions': 'off',
    },
  },
  {
    files: ['**/*.test.ts'],
    rules: {
      'no-restricted-syntax': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: ['**/*.mjs', '**/*.js'],
    ...tseslint.configs.disableTypeChecked,
  },
  prettier,
);
