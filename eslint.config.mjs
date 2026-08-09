import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import importX from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import designTokenRules from './tools/design-sync/eslint-design-rules.json' with { type: 'json' };

/**
 * Repository-wide ESLint configuration.
 *
 * Three rule sets here are architectural rather than stylistic and are the
 * reason this file is not just the recommended presets:
 *
 * 1. `import-x/extensions` enforces the `.js` extension on every local import,
 *    which the coding standards require for ESM resolution.
 * 2. `no-restricted-imports` inside `packages/task-engine` forbids every I/O
 *    module. Plan section 11.2 makes "the task engine has no I/O" a property of
 *    the dependency graph rather than of discipline, and this is the part of
 *    that guarantee a package boundary cannot express on its own.
 * 3. The design-token rules in the phone app make "the design system is the
 *    source of truth for anything a user sees" a build failure rather than a
 *    standing instruction. They live in a JSON file so the same selectors that
 *    run here are the ones the test in `tools/design-sync` runs.
 */

/**
 * The engine may not read the wall clock.
 *
 * Hoisted out of the base block because `no-restricted-syntax` replaces rather
 * than merges: any block that adds a selector has to restate these, or the
 * files it covers quietly lose the clock rule.
 */
const CLOCK_RULES = [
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
      'no-restricted-syntax': ['error', ...CLOCK_RULES],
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
      'no-restricted-syntax': ['error', ...CLOCK_RULES, ...designTokenRules],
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
