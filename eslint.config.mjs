import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join, relative } from 'node:path';

import eslintComments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import importX from 'eslint-plugin-import-x';
import { jsdoc } from 'eslint-plugin-jsdoc';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import { onlyFunctionJsdoc } from './tools/strip-comments/src/only-function-jsdoc.mjs';

// Why each ban exists: decisions/0070.

// Kept as values because `no-restricted-syntax` replaces its array per file: AGENTS.md invariant 5, decisions/0070.
const NO_WALL_CLOCK = [
  {
    selector: "MemberExpression[object.name='Date'][property.name='now']",
    message:
      'The engine must take its clock as an input. Reading the wall clock inside the engine is what makes a season unreplayable. Accept a Clock or an ISO date instead.',
  },
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message:
      'The engine must take its clock as an input. Reading the wall clock inside the engine is what makes a season unreplayable. Accept a Clock or an ISO date instead.',
  },
];

const SIZE_PROPERTIES =
  'fontSize|lineHeight|borderRadius|padding|paddingTop|paddingBottom|paddingLeft|paddingRight|paddingHorizontal|paddingVertical|paddingStart|paddingEnd|margin|marginTop|marginBottom|marginLeft|marginRight|marginHorizontal|marginVertical|marginStart|marginEnd|gap|rowGap|columnGap|minHeight';

const NO_HARDCODED_DESIGN_VALUES = [
  {
    selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$/]',
    message:
      "A hex colour is a colour the design system does not know about. Take it from `@trellis/design-tokens`: `color('text.primary', scheme)` for a semantic role, or `tokens.color.status.*` for a status hue.",
  },
  {
    selector: `Property[key.name=/^(${SIZE_PROPERTIES})$/] > Literal`,
    message:
      'Every size a gardener sees comes from `@trellis/design-tokens`: `tokens.space`, `tokens.layout`, `tokens.radius`, `tokens.border`, `tokens.touch` or `tokens.type.scale`. A number typed here cannot move when the system moves.',
  },
  {
    selector: `Property[key.name=/^(${SIZE_PROPERTIES})$/] > BinaryExpression`,
    message:
      'A size worked out by arithmetic lands on the scale by accident. Name the token you mean: `tokens.space.xs`, `tokens.radius.md`, and so on.',
  },
  {
    selector: 'Property[key.name="opacity"] > Literal[value>0][value<1]',
    message:
      'A fade a gardener sees comes from `@trellis/design-tokens`: `tokens.opacity.*`. A number typed here cannot move when the system moves.',
  },
];

// Folk measures in gardener-facing prose: decisions/0070.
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
      'Folk measure in gardener-facing prose. State the dimension as a number with a unit, or offer banded choices or a photograph and state the precise number back. The vocabulary is packages/crop-schema/src/folk-measures.json.',
  },
  {
    selector: `TemplateElement[value.raw=/${FOLK_MEASURE_PATTERN}/i]`,
    message:
      'Folk measure in gardener-facing prose. State the dimension as a number with a unit, or offer banded choices or a photograph and state the precise number back. The vocabulary is packages/crop-schema/src/folk-measures.json.',
  },
];

// A unit named in a string a gardener reads: decisions/0070.
const HARDCODED_UNIT_PATTERN = new RegExp(
  JSON.parse(
    readFileSync(join(import.meta.dirname, 'packages/crop-schema/src/unit-tokens.json'), 'utf8'),
  ).patterns.join('|'),
  'u',
).source;

const HARDCODED_UNIT_MESSAGE =
  'Hardcoded unit in a string the gardener reads. The gardener chooses whether they read millimetres or inches and Celsius or Fahrenheit, so state the figure through formatMeasurement() from @trellis/domain and let a template slot carry the unit its source used. The vocabulary is packages/crop-schema/src/unit-tokens.json.';

const NO_ENGINE_IO = {
  group: ['node:*', 'fs', 'path', 'http', 'https', 'child_process'],
  message:
    'packages/task-engine is a pure function of an assembled context. It may not perform I/O. Move the read into the caller and pass the value in.',
};

// Metro bundles the engine into the phone and has no `node:fs`: decisions/0070.
const NO_UNBUNDLABLE_CROP_SCHEMA = {
  name: '@trellis/crop-schema',
  message:
    'Import @trellis/crop-schema/pure. The package root also exports the loader that reads data/crops, and Metro cannot bundle node:fs into the phone app, which is where this engine now runs.',
};

// Every file a `/pure` export can reach is walked, not listed: decisions/0070.
const WORKSPACE_PACKAGES = new Map(
  readdirSync(join(import.meta.dirname, 'packages'), { withFileTypes: true })
    .map((entry) => entry.name)
    .filter((dir) => existsSync(join(import.meta.dirname, 'packages', dir, 'package.json')))
    .map((dir) => {
      const manifest = JSON.parse(
        readFileSync(join(import.meta.dirname, 'packages', dir, 'package.json'), 'utf8'),
      );
      return [manifest.name, { dir, exports: manifest.exports ?? {} }];
    }),
);

// An `exports` entry is either the path itself or a condition map holding it.
const exportTarget = (entry) =>
  [entry, entry?.default, entry?.import].find((target) => typeof target === 'string');

const relativeTarget = (specifier, importer) => {
  if (!specifier.endsWith('.js')) return undefined;
  const target = join(dirname(importer), specifier.replace(/\.js$/u, '.ts'));
  return existsSync(target) ? target : undefined;
};

const packageTarget = (specifier) => {
  const [scope, name, ...subpath] = specifier.split('/');
  const pkg = WORKSPACE_PACKAGES.get(`${scope}/${name}`);
  const target = exportTarget(pkg?.exports[['.', ...subpath].join('/')]);
  return target === undefined ? undefined : join(import.meta.dirname, 'packages', pkg.dir, target);
};

const resolveWorkspaceImport = (specifier, importer) =>
  specifier.startsWith('.') ? relativeTarget(specifier, importer) : packageTarget(specifier);

const workspaceImportsOf = (file) =>
  [...readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/gu)]
    .map(([, specifier]) => resolveWorkspaceImport(specifier, file))
    .filter((target) => target !== undefined);

const PURE_REACHABLE_FILES = (() => {
  const queue = [...WORKSPACE_PACKAGES.values()].flatMap((pkg) => {
    const target = exportTarget(pkg.exports['./pure']);
    return target === undefined ? [] : [join(import.meta.dirname, 'packages', pkg.dir, target)];
  });
  const reached = new Set();
  while (queue.length > 0) {
    const file = queue.pop();
    if (!reached.has(file)) {
      reached.add(file);
      queue.push(...workspaceImportsOf(file));
    }
  }
  return [...reached].map((file) => relative(import.meta.dirname, file));
})();

const NO_PHONE_BUNDLE_IO = {
  regex: `^(node:.+|${builtinModules.filter((name) => !name.includes(':')).join('|')})$`,
  message:
    'This file is reachable from a /pure entry point, which Metro bundles into the phone app, and Metro has no Node builtins. Either keep the I/O behind the package root entry and pass the value in, or stop importing this package root from a file the bundle reaches.',
};

// The device's host globals, hand-written: decisions/0070.
const REACT_NATIVE_GLOBALS = {
  __DEV__: 'readonly',
  AbortController: 'readonly',
  AbortSignal: 'readonly',
  Blob: 'readonly',
  cancelAnimationFrame: 'readonly',
  cancelIdleCallback: 'readonly',
  clearImmediate: 'readonly',
  clearInterval: 'readonly',
  clearTimeout: 'readonly',
  console: 'readonly',
  ErrorUtils: 'readonly',
  Event: 'readonly',
  EventTarget: 'readonly',
  fetch: 'readonly',
  File: 'readonly',
  FileReader: 'readonly',
  FormData: 'readonly',
  global: 'readonly',
  Headers: 'readonly',
  navigator: 'readonly',
  performance: 'readonly',
  queueMicrotask: 'readonly',
  // Not a runtime value: `@types/react` declares it as an ambient namespace.
  React: 'readonly',
  Request: 'readonly',
  requestAnimationFrame: 'readonly',
  requestIdleCallback: 'readonly',
  Response: 'readonly',
  setImmediate: 'readonly',
  setInterval: 'readonly',
  setTimeout: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  WebSocket: 'readonly',
  XMLHttpRequest: 'readonly',
};

const NO_UNRINGED_PRESSABLE = {
  name: 'react-native',
  importNames: ['Pressable'],
  message:
    "Import Pressable from the app's own `ui/pressable`, which carries the design system's focus ring. React Native's own Pressable draws no focus treatment, and a control without one cannot be reached by a hardware keyboard, by switch access or by voice control.",
};

const NO_LOOSE_WINDOW_WIDTH = {
  name: 'react-native',
  importNames: ['useWindowDimensions'],
  message:
    'Ask `layout/use-width` for the reading a surface actually needs: useNavigationRail, useReadingMeasure or useRailInset. A surface that reads the window itself decides what its own width means, and the design system settles that once.',
};

// What Metro bundles onto the device; the rest of `apps/app` runs in Node.
const APP_RUNTIME_FILES = ['apps/app/index.ts', 'apps/app/src/**/*.ts', 'apps/app/src/**/*.tsx'];

// A pattern and not a name list: decisions/0070.
const NO_PROVIDER_SDK = {
  group: ['ai', '@ai-sdk/*', '@anthropic-ai/*', 'openai', '@google/*', 'cohere-ai', 'ollama'],
  message: 'No model SDK is imported anywhere: decisions/0076.',
};

const NO_HARDCODED_UNITS = [
  {
    selector: `Literal[value=/${HARDCODED_UNIT_PATTERN}/]`,
    message: HARDCODED_UNIT_MESSAGE,
  },
  {
    selector: `TemplateElement[value.raw=/${HARDCODED_UNIT_PATTERN}/]`,
    message: HARDCODED_UNIT_MESSAGE,
  },
];

// The comment bans: decisions/0070.
const MONTH_NAMES =
  'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec';

const DATE_IN_COMMENT = new RegExp(
  [
    String.raw`\b\d{4}-\d{2}-\d{2}(?!-)`,
    String.raw`\b\d{1,2}(?:st|nd|rd|th)?\s+(?:${MONTH_NAMES})\.?\s+\d{4}\b`,
    String.raw`\b(?:${MONTH_NAMES})\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b`,
    String.raw`\b(?:${MONTH_NAMES})\.?\s+\d{4}\b`,
  ].join('|'),
  'iu',
);

const ATTRIBUTION_IN_COMMENT = new RegExp(
  [
    String.raw`\bcaptains?\b`,
    String.raw`\bthe (?:skipper|driving dev|reviewer|author)\b`,
    String.raw`@author\b`,
    String.raw`\b(?:Co-Authored-By|Signed-off-by)\b`,
  ].join('|'),
  'iu',
);

const COMMENT_LINE_WRAP = /\s*(?:\r?\n\s*\*?)\s*/g;

const TOKEN_WITH_A_WEB_ADDRESS = /\S*https?:\/\/\S*/gu;

const ownsItsLine = (sourceCode, comment) =>
  comment.type === 'Line' &&
  sourceCode.lines[comment.loc.start.line - 1].slice(0, comment.loc.start.column).trim() === '';

const continuesTheRun = (sourceCode, previous, comment) =>
  previous !== null &&
  previous.loc.end.line === comment.loc.start.line - 1 &&
  ownsItsLine(sourceCode, previous) &&
  ownsItsLine(sourceCode, comment);

const isParagraphBreak = (comment) => comment.value.trim() === '';

const commentRuns = (sourceCode) => {
  const runs = [];
  let previous = null;
  for (const comment of sourceCode.getAllComments()) {
    if (isParagraphBreak(comment)) previous = null;
    else if (continuesTheRun(sourceCode, previous, comment)) {
      runs[runs.length - 1].push(comment);
      previous = comment;
    } else {
      runs.push([comment]);
      previous = comment;
    }
  }
  return runs;
};

const proseOf = (run) =>
  run
    .map((comment) => comment.value.trim())
    .join(' ')
    .replace(COMMENT_LINE_WRAP, ' ')
    .replace(TOKEN_WITH_A_WEB_ADDRESS, ' ');

const commentBanRule = (pattern, messageId, message) => ({
  meta: { type: 'problem', schema: [], messages: { [messageId]: message } },
  create(context) {
    return {
      Program() {
        for (const run of commentRuns(context.sourceCode)) {
          if (pattern.test(proseOf(run))) {
            context.report({ loc: run[0].loc, messageId });
          }
        }
      },
    };
  },
});

const COMMENT_BANS = {
  rules: {
    'no-dated-comment': commentBanRule(
      DATE_IN_COMMENT,
      'dated',
      'A comment may not carry a date. Git holds when a line changed, and a comment that states a date is history rather than a fact about the world outside this repository.',
    ),
    'no-attributed-comment': commentBanRule(
      ATTRIBUTION_IN_COMMENT,
      'attributed',
      'A comment may not attribute a decision to a person. State what is true, and put the reason for a choice in the PR body.',
    ),
    'only-function-jsdoc': onlyFunctionJsdoc,
  },
};

const POSITIONAL_PARAM = ':function[params.length>1] > :matches(Identifier, AssignmentPattern)';

/**
 * Lists the members of a union type annotation, or the annotation alone when it is no union.
 */
const unionMembersOf = (type) => (type?.type === 'TSUnionType' ? type.types : [type]);

/**
 * Tells whether a type annotation is `boolean` or a union holding `boolean`.
 */
const isBooleanType = (type) =>
  unionMembersOf(type).some((member) => member?.type === 'TSBooleanKeyword');

/**
 * Tells whether a parameter is annotated boolean or defaults to a boolean literal.
 */
const isBooleanParam = (param) =>
  param.type === 'AssignmentPattern'
    ? typeof param.right.value === 'boolean' || isBooleanParam(param.left)
    : isBooleanType(param.typeAnnotation?.typeAnnotation);

const SHAPE = {
  rules: {
    'no-positional-boolean': {
      meta: {
        type: 'suggestion',
        schema: [],
        messages: { flag: 'Pass a named field or a union instead of a positional boolean.' },
      },
      create(context) {
        return {
          [POSITIONAL_PARAM]: (node) => {
            if (isBooleanParam(node)) {
              context.report({ node, messageId: 'flag' });
            }
          },
        };
      },
    },
  },
};

const SOURCE_TREES = ['apps/app/**', 'apps/engine/**', 'packages/**', 'tools/**', '*.mjs'];

const ONLY_PARAM_AND_RETURNS = 'JsdocBlock:has(JsdocTag[tag!=/^(?:param|returns)$/])';

const WARNING_TERMS = ['todo', 'fixme', 'xxx', 'hack'];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.vercel/**',
      // The generated native projects: ESLint reads no `.gitignore`.
      'apps/app/android/**',
      'apps/app/ios/**',
      // Written by `supabase gen types`: `pnpm db:types`.
      'packages/db/src/generated/**',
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
    },
    plugins: { 'import-x': importX, comments: COMMENT_BANS, shape: SHAPE },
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
      'no-restricted-imports': ['error', { patterns: [NO_PROVIDER_SDK] }],
      eqeqeq: ['error', 'always'],
    },
  },
  {
    // Node's globals for everything outside the device. Globals merge, so withhold them here.
    ignores: APP_RUNTIME_FILES,
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: APP_RUNTIME_FILES,
    languageOptions: { globals: REACT_NATIVE_GLOBALS },
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NO_UNRINGED_PRESSABLE, NO_LOOSE_WINDOW_WIDTH], patterns: [NO_PROVIDER_SDK] },
      ],

      // On despite typescript-eslint's advice, because the app's program types `Buffer`: decisions/0070.
      'no-undef': 'error',
    },
  },
  {
    files: ['packages/task-engine/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...NO_WALL_CLOCK, ...NO_HARDCODED_UNITS],
      'no-restricted-imports': [
        'error',
        { paths: [NO_UNBUNDLABLE_CROP_SCHEMA], patterns: [NO_ENGINE_IO, NO_PROVIDER_SDK] },
      ],
    },
  },
  {
    // Carries the other bans forward: AGENTS.md invariant 5.
    files: PURE_REACHABLE_FILES,
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NO_UNBUNDLABLE_CROP_SCHEMA], patterns: [NO_PHONE_BUNDLE_IO, NO_PROVIDER_SDK] },
      ],
    },
  },
  {
    // Add a file here the moment the product speaks from a new one: AGENTS.md invariant 14, decisions/0070.
    files: [
      'packages/task-engine/src/container-places.ts',
      'packages/task-engine/src/frost-night.ts',
      'packages/task-engine/src/generate.ts',
      'packages/task-engine/src/rules/*.ts',
      'packages/task-engine/src/templates.ts',
      'packages/task-engine/src/templates/*.ts',
      'packages/task-engine/src/verbs.ts',
      'packages/task-engine/src/weather-clauses.ts',
      'packages/climate/src/frost-confidence.ts',
      'apps/engine/src/copy.ts',
      'apps/engine/src/notify/copy.ts',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...NO_WALL_CLOCK,
        ...NO_FOLK_MEASURES,
        ...NO_HARDCODED_UNITS,
      ],
    },
  },
  {
    // Tools and CLIs touch the outside world, so the engine rules do not apply.
    files: ['tools/**/*.ts', 'packages/*/src/cli.ts', 'packages/db/**/*.ts'],
    rules: {
      'no-console': 'off',
      'no-restricted-syntax': 'off',
    },
  },
  {
    // Prints what it packaged into the build log.
    files: ['apps/engine/build.ts'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    // Metro resolves an extensionless path; the `.js` rule is for Node's ESM resolver.
    files: ['apps/app/**/*.ts', 'apps/app/**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended],
    rules: {
      'import-x/extensions': [
        'error',
        'never',
        {
          ignorePackages: true,
        },
      ],
    },
  },
  {
    // `.tsx` only: drawn surfaces live there. See decisions/0070.
    files: ['apps/app/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...NO_WALL_CLOCK,
        ...NO_HARDCODED_DESIGN_VALUES,
        ...NO_FOLK_MEASURES,
        ...NO_HARDCODED_UNITS,
      ],
    },
  },
  {
    // Google's branding rules fix this button's colours and sizes: decisions/0070.
    files: ['apps/app/src/ui/google-button.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...NO_WALL_CLOCK,
        ...NO_FOLK_MEASURES,
        ...NO_HARDCODED_UNITS,
      ],
    },
  },
  {
    // The two edges that hand the engine a clock: AGENTS.md invariant 6.
    files: ['apps/app/src/device/clock.ts', 'apps/engine/src/clock.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...NO_FOLK_MEASURES, ...NO_HARDCODED_UNITS],
    },
  },
  {
    // The file that wraps `Pressable`; the other bans are restated: AGENTS.md invariant 5.
    files: ['apps/app/src/ui/pressable.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NO_LOOSE_WINDOW_WIDTH], patterns: [NO_PROVIDER_SDK] },
      ],
    },
  },
  {
    // The file that reads the window's width; the other bans are restated: AGENTS.md invariant 5.
    files: ['apps/app/src/layout/use-width.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NO_UNRINGED_PRESSABLE], patterns: [NO_PROVIDER_SDK] },
      ],
    },
  },
  {
    // Every app source file is gardener prose: decisions/0080.
    files: ['apps/app/src/**/*.ts'],
    ignores: ['**/*.test.ts', '**/generated/**', 'apps/app/src/device/clock.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...NO_WALL_CLOCK,
        ...NO_FOLK_MEASURES,
        ...NO_HARDCODED_UNITS,
      ],
    },
  },
  {
    // Node resolves these two files' imports as written: decisions/0068.
    files: ['apps/app/app.config.ts', 'apps/app/build-env.ts'],
    rules: {
      'import-x/extensions': 'off',
    },
  },
  {
    files: ['**/*.mjs', '**/*.js'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    // Metro reads its configuration through Node's CommonJS loader.
    files: ['apps/app/metro.config.js'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    // The only two files that load a module on demand: decisions/0068.
    files: ['apps/app/index.ts', 'apps/app/src/crash/build.ts'],
    languageOptions: { globals: { ...REACT_NATIVE_GLOBALS, require: 'readonly' } },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    // Every tree; `generated` is ignored: decisions/0070.
    files: SOURCE_TREES,
    ignores: ['**/generated/**'],
    rules: {
      'comments/no-dated-comment': 'error',
      'comments/no-attributed-comment': 'error',
      'comments/only-function-jsdoc': 'error',
      'no-warning-comments': ['error', { terms: WARNING_TERMS, location: 'anywhere' }],
      'max-params': ['error', { max: 3 }],
      'shape/no-positional-boolean': 'error',
    },
  },
  { linterOptions: { reportUnusedDisableDirectives: 'error', reportUnusedInlineConfigs: 'error' } },
  eslintComments.recommended,
  {
    rules: {
      '@eslint-community/eslint-comments/require-description': ['error', { ignore: [] }],
      '@eslint-community/eslint-comments/disable-enable-pair': ['error', { allowWholeFile: false }],
      '@eslint-community/eslint-comments/no-restricted-disable': ['error', 'comments/*', 'jsdoc/*'],
    },
  },
  jsdoc({
    files: SOURCE_TREES,
    ignores: ['**/generated/**'],
    settings: { mode: 'typescript' },
    rules: {
      'jsdoc/no-restricted-syntax': [
        'error',
        {
          contexts: [
            {
              comment: ONLY_PARAM_AND_RETURNS,
              context: 'any',
              message: 'A JSDoc block holds a description, @param and @returns only.',
            },
          ],
        },
      ],
      'jsdoc/check-tag-names': ['error', { typed: true }],
      'jsdoc/require-description': ['error', { contexts: ['any'] }],
      'jsdoc/require-param-description': ['error', { contexts: ['any'] }],
      'jsdoc/require-returns-description': 'error',
      'jsdoc/no-types': 'error',
      'jsdoc/check-param-names': [
        'error',
        { checkDestructured: false, disableMissingParamChecks: true },
      ],
      'jsdoc/require-param': 'off',
      'jsdoc/require-returns': 'off',
      'jsdoc/require-returns-check': 'error',
      'jsdoc/no-bad-blocks': 'error',
      'jsdoc/no-blank-blocks': 'error',
      'jsdoc/no-blank-block-descriptions': 'error',
      'jsdoc/require-hyphen-before-param-description': ['error', 'always'],
      'jsdoc/tag-lines': ['error', 'never', { startLines: 1 }],
      'jsdoc/check-alignment': 'error',
      'jsdoc/no-multi-asterisks': 'error',
      'jsdoc/require-jsdoc': 'off',
    },
  }),
  prettier,
);
