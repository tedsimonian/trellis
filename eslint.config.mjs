import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join, relative } from 'node:path';

import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import importX from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Repository-wide ESLint configuration.
 *
 * Eight rule sets here are architectural rather than stylistic and are the
 * reason this file is not just the recommended presets:
 *
 * 1. `import-x/extensions` enforces the `.js` extension on every local import,
 *    which Node's ESM resolver needs. Metro resolves an extensionless path
 *    itself, so the phone app gets the opposite setting below.
 * 2. `no-restricted-imports` inside `packages/task-engine` forbids every I/O
 *    module, which makes "the task engine has no I/O" a property of the
 *    dependency graph rather than of discipline.
 * 3. `no-restricted-syntax` inside the task engine forbids folk measures in the
 *    template catalogue and a hardcoded unit anywhere in the package. See the
 *    blocks below.
 * 4. `no-restricted-syntax` inside the phone app refuses a raw colour and a raw
 *    size, which makes "the design system is the source of truth for anything a
 *    user sees" a build failure rather than a standing instruction. See
 *    NO_HARDCODED_DESIGN_VALUES below.
 * 5. `no-restricted-imports` inside the phone app refuses React Native's own
 *    `Pressable`, so every control is drawn by the one that carries the design
 *    system's focus ring. See NO_UNRINGED_PRESSABLE below.
 * 6. `no-restricted-imports` refuses every model SDK outside the one adapter
 *    directory in `packages/agent`, which is what makes "no provider is named
 *    outside one package" a build failure rather than an intention. See
 *    NO_PROVIDER_SDK below.
 * 7. The `comments` plugin below refuses a date, an attribution and a JSDoc
 *    parameter or return tag inside any comment, which is the machine-checkable
 *    part of the comment rule. See COMMENT_BANS below.
 * 8. `no-restricted-imports` refuses every Node builtin in every file the phone
 *    app's bundler can reach through a `/pure` export, which is stated against
 *    the module graph rather than against one importer. See
 *    PURE_REACHABLE_FILES and NO_PHONE_BUNDLE_IO below.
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
      'The engine must take its clock as an input. Reading the wall clock inside the engine is what makes a season unreplayable. Accept a Clock or an ISO date instead.',
  },
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message:
      'The engine must take its clock as an input. Reading the wall clock inside the engine is what makes a season unreplayable. Accept a Clock or an ISO date instead.',
  },
];

/**
 * The raw-colour and raw-size ban, over the phone app's drawn surfaces.
 *
 * `packages/design-tokens` is the design system in code and owns every value a
 * gardener sees, so a colour or a size typed into a screen is a value nothing
 * owns.
 *
 * The arithmetic selector is the third one because `SPACING / 2` lands on the
 * scale by accident: it can produce a spacing step that happens to exist and a
 * radius that does not.
 */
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
];

/**
 * The folk-measure ban, over gardener-facing prose only.
 *
 * Every dimension the product states is a number with a unit, because a coin, a
 * mug and a hand span are different sizes in different countries. The ban
 * governs engine-authored strings and not only the drawn surfaces.
 *
 * The scope is a named list on purpose. A repository-wide word ban would fire
 * on `prune.pinch`, which is an enum value, and on every identifier that
 * happens to contain `hand` or `can`. The files listed further down are between
 * them every string in TypeScript that a gardener reads: the task catalogue,
 * the verb each kind of job is finished with, the one warning the product
 * writes about a place rather than about a task, the generator itself, the two
 * diary lines the engine files in its own voice, every sentence a notification
 * carries, and the phone app's own copy modules. `cancelledLines` in
 * `apps/engine/src/copy.ts` puts a held candidate's `said` verbatim into
 * `diary_entries.body`, which is append-only, so a folk measure that reaches it
 * cannot be taken back.
 *
 * The other half of the surface is the curated crop records, whose prose sits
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
      'Folk measure in gardener-facing prose. State the dimension as a number with a unit, or offer banded choices or a photograph and state the precise number back. The vocabulary is packages/crop-schema/src/folk-measures.json.',
  },
  {
    selector: `TemplateElement[value.raw=/${FOLK_MEASURE_PATTERN}/i]`,
    message:
      'Folk measure in gardener-facing prose. State the dimension as a number with a unit, or offer banded choices or a photograph and state the precise number back. The vocabulary is packages/crop-schema/src/folk-measures.json.',
  },
];

/**
 * The hardcoded-unit ban, over the task engine and the phone app.
 *
 * The gardener chooses their units, so no string in the product may name one. A
 * measurement reaches a person through `formatMeasurement` in `@trellis/domain`,
 * and a template slot carries the unit its source used rather than the unit the
 * sentence prints.
 *
 * Every pattern requires the unit to follow a space or a closing brace, which is
 * what lets this run over the whole of `packages/task-engine` including the
 * catalogue that has to say `unit: 'mm'` to declare which unit a slot carries. A
 * unit inside a sentence is caught; a unit named as data is not.
 *
 * The other half of the surface is the curated crop records, whose prose sits in
 * YAML that ESLint never reads. That gate is `gardenerProse()` in
 * `packages/crop-schema/src/schema.ts`, and it runs on `pnpm crops:validate`.
 * Both read `unit-tokens.json`, so neither can drift.
 */
const HARDCODED_UNIT_PATTERN = new RegExp(
  JSON.parse(
    readFileSync(join(import.meta.dirname, 'packages/crop-schema/src/unit-tokens.json'), 'utf8'),
  ).patterns.join('|'),
  'u',
).source;

/** What a developer who tripped the gate needs to know, in one sentence each way. */
const HARDCODED_UNIT_MESSAGE =
  'Hardcoded unit in a string the gardener reads. The gardener chooses whether they read millimetres or inches and Celsius or Fahrenheit, so state the figure through formatMeasurement() from @trellis/domain and let a template slot carry the unit its source used. The vocabulary is packages/crop-schema/src/unit-tokens.json.';

/**
 * The I/O ban that makes "the task engine is a pure function of its context" a
 * property of the dependency graph.
 */
const NO_ENGINE_IO = {
  group: ['node:*', 'fs', 'path', 'http', 'https', 'child_process'],
  message:
    'packages/task-engine is a pure function of an assembled context. It may not perform I/O. Move the read into the caller and pass the value in.',
};

/**
 * The other half of the same guarantee, stated against a workspace package
 * rather than against Node.
 *
 * Metro bundles this engine into the phone app, and Metro has no `node:fs`.
 * `@trellis/crop-schema` exports the loader that reads `data/crops` beside the
 * schema, so importing the package root drags the filesystem into the app's
 * bundle graph and fails the whole build rather than the one import.
 * `@trellis/crop-schema/pure` is the half without it.
 */
const NO_UNBUNDLABLE_CROP_SCHEMA = {
  name: '@trellis/crop-schema',
  message:
    'Import @trellis/crop-schema/pure. The package root also exports the loader that reads data/crops, and Metro cannot bundle node:fs into the phone app, which is where this engine now runs.',
};

/**
 * The same guarantee again, stated once against the module graph instead of
 * once per importer.
 *
 * A package that exports `./pure` is telling Metro that subpath is safe to
 * bundle, and Metro has no Node builtins at all, not just no `node:fs`. What
 * the promise covers is every file that entry point can reach, so the file list
 * is walked from every `./pure` export in the workspace rather than written
 * down. The package that adopts the idiom next is covered by its own
 * package.json and needs no edit here.
 *
 * The walk follows relative imports and `@trellis/*` imports through each
 * package's `exports` map. An npm dependency is Metro's problem rather than
 * this rule's, and a builtin reached through one would be reported against the
 * dependency's own file, which nothing here lints.
 *
 * The ban is a `regex` rather than a `group` because a `group` entry is matched
 * the way a .gitignore line is, so the builtin named `domain` would also refuse
 * `@trellis/domain`.
 */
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

/**
 * What the phone app's own source may name without declaring it.
 *
 * The app runs on Hermes, which is neither a browser nor Node. `globals.browser`
 * would make `localStorage`, `document` and `window.alert` lint clean in app
 * source and `globals.node` would do the same for `Buffer`, `process` and
 * `__dirname`; none of the six exists on the device, and every one of them
 * crashes in the gardener's hands.
 *
 * The list is hand-written rather than taken from `eslint-plugin-react-native`
 * on purpose: that plugin's environment declares `document`, `window`, `alert`
 * and `__dirname` for React Native Web's benefit, which is the hole rather
 * than the fix.
 *
 * The ECMAScript built-ins, `Intl` and `globalThis` among them, are not listed
 * because ESLint supplies them from `ecmaVersion`. Everything here is a host
 * global instead: the runtime provides it, the language does not.
 *
 * Adding an entry needs evidence that Hermes or React Native really ships it.
 * `URL` and `URLSearchParams` are here because `react-native-url-polyfill` is
 * a dependency of the app and installs them.
 */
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
  // Not a runtime value: the automatic JSX transform means nothing imports
  // React, and `@types/react` declares the name as an ambient namespace so
  // `React.ReactNode` still resolves in a type position. `no-undef` cannot see
  // the difference, and TypeScript can: using the name as a value in a module
  // is TS2686, "refers to a UMD global".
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

/**
 * The one `Pressable` the phone app may draw a control with.
 *
 * A control without a focus treatment cannot be reached by a hardware keyboard,
 * by switch access or by voice control. `apps/app/src/ui/pressable.tsx` carries
 * the treatment, and it is a component rather than a hook so that a control
 * cannot be drawn without one. This rule is the other half of that: React
 * Native's own `Pressable` is refused everywhere in app source, so a new control
 * gets the ring by writing the import every existing control already writes
 * rather than by somebody remembering.
 */
const NO_UNRINGED_PRESSABLE = {
  name: 'react-native',
  importNames: ['Pressable'],
  message:
    "Import Pressable from the app's own `ui/pressable`, which carries the design system's focus ring. React Native's own Pressable draws no focus treatment, and a control without one cannot be reached by a hardware keyboard, by switch access or by voice control.",
};

/**
 * The one module in the phone app that may read the window's width.
 *
 * The three readings a surface is allowed to ask for are in
 * `apps/app/src/layout/use-width.ts`. A surface that read the window for itself
 * would be deciding what its own width means. This is the same shape as the
 * `Pressable` ban above and it is there for the same reason: one answer,
 * reached by writing the import every other surface already writes.
 */
const NO_LOOSE_WINDOW_WIDTH = {
  name: 'react-native',
  importNames: ['useWindowDimensions'],
  message:
    'Ask `layout/use-width` for the reading a surface actually needs: useNavigationRail, useReadingMeasure or useRailInset. A surface that reads the window itself decides what its own width means, and the design system settles that once.',
};

/**
 * The phone app's own source, meaning everything Metro bundles onto the
 * device. `index.ts` is the entry point React Native registers; everything
 * else lives under `src/`.
 *
 * The rest of `apps/app`, which is `app.config.ts`, `build-env.ts` and
 * `scripts/**`, genuinely runs in Node at build time and keeps Node's
 * globals.
 */
const APP_RUNTIME_FILES = ['apps/app/index.ts', 'apps/app/src/**/*.ts', 'apps/app/src/**/*.tsx'];

/**
 * The model SDKs, refused everywhere except the one directory that may hold one.
 *
 * No model, provider or vendor SDK is named outside one package, and inside that
 * package only `src/adapters` may import a transport. That boundary is the whole
 * of what makes the layer model agnostic, and an intention nothing enforces is
 * not a boundary. `packages/agent/src/adapters` is exempted below; every other
 * file in the repository, including the rest of `packages/agent`, gets this.
 *
 * The pattern rather than a name list, because new provider packages reach the
 * ecosystem faster than a hand-kept list would be reviewed. `ai` itself is named
 * because it carries the gateway provider.
 */
const NO_PROVIDER_SDK = {
  group: ['ai', '@ai-sdk/*', '@anthropic-ai/*', 'openai', '@google/*', 'cohere-ai', 'ollama'],
  message:
    'A model SDK may only be imported inside packages/agent/src/adapters. Everything above that boundary names a purpose and never a model or a transport: see packages/agent/README.md.',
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

/**
 * The comment bans, enforced rather than only written down.
 *
 * Names and types are the documentation, so a comment survives only as a
 * one-line fact about the world outside this repository or as a pointer to a
 * decision record. Three of the things a comment may never carry are detectable
 * by pattern, so the gate refuses them rather than a reviewer catching them:
 * a date, an attribution, and a JSDoc parameter or return tag.
 *
 * What these deliberately do not catch. A measurement, a timing and a narrative
 * of what the code used to do have no reliable pattern and stay a review
 * matter. A pointer at a file that no longer exists is not checked either,
 * because a comment names a path in prose and resolving one would mean parsing
 * English.
 *
 * Scope. ESLint parses JavaScript and TypeScript and nothing else, so the SQL
 * migrations and the two environment example files are out of reach of these
 * rules by construction. That is the right answer for both: a migration is
 * itself the historical record of a schema change, so a date in one is its
 * subject matter rather than slop, and an example environment file carries
 * sample values rather than prose.
 *
 * The date pattern needs a year next to a month or a full ISO date, so a
 * calendar reference in product data, "sow in April" or "the 2027 season",
 * does not trip it. A date really does need a year to be a date.
 *
 * These three are on over every tree in the repository, named on the block
 * near the end of this file, rather than on everywhere with holes cut back
 * out of it. A `generated` directory is ignored throughout: nobody
 * hand-tidies a file whose first line says DO NOT EDIT, so the condition the
 * outside-world exception rests on is never met there. The prose a generator
 * emits lives in a string literal in the generator, and ESLint reads comments
 * and never the contents of a string, so these rules never reach it in either
 * place. It is swept by hand in the generator's own source, and nothing
 * automated will catch it if it drifts.
 */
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

const DOC_TAG_IN_COMMENT = /@(?:param|arg|argument|returns?)\b/u;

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
      'A comment may not attribute a decision to a person. State what is true, and put a choice that needed making into a decision record.',
    ),
    'no-doc-tag-comment': commentBanRule(
      DOC_TAG_IN_COMMENT,
      'docTag',
      'A comment may not carry a @param, @arg or @returns tag. The parameter list and the return type are the documentation.',
    ),
  },
};

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      // Build output and machine state from the Vercel CLI, which includes a
      // copy of the engine's bundle. See `.gitignore`.
      '**/.vercel/**',
      // The generated native projects, written by `expo prebuild`. ESLint reads
      // no `.gitignore` at all, so a directory git ignores is still walked, and
      // `apps/app/.gitignore` cannot speak for it. `.prettierignore` carries the
      // same pair for its own reason.
      'apps/app/android/**',
      'apps/app/ios/**',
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
    plugins: { 'import-x': importX, comments: COMMENT_BANS },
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
    // Node's globals, for everything that runs in Node: the tools, the CLIs,
    // the configuration files, and the build-time half of the phone app.
    // Stated as an exclusion rather than a file list because Node is the
    // default here and the device is the exception.
    //
    // Flat config merges `languageOptions.globals` rather than replacing it,
    // so a later block cannot take these away again. Withholding them from the
    // app's runtime source is the only way it gets `no-undef` on `process` and
    // `Buffer`.
    ignores: APP_RUNTIME_FILES,
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // The other half: the device gets the device's globals and nothing else.
    // See REACT_NATIVE_GLOBALS above.
    files: APP_RUNTIME_FILES,
    languageOptions: { globals: REACT_NATIVE_GLOBALS },
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NO_UNRINGED_PRESSABLE, NO_LOOSE_WINDOW_WIDTH], patterns: [NO_PROVIDER_SDK] },
      ],

      // Back on, against typescript-eslint's blanket recommendation to leave it
      // off. That recommendation holds wherever TypeScript already reports an
      // undefined name, and here TypeScript does not: the app's program
      // inherits `"lib": ["ESNext", "DOM"]` from `expo/tsconfig.base` and
      // carries `"types": ["node"]` for the build-time files in the same
      // program, so `localStorage` and `Buffer` both typecheck. This rule plus
      // the globals above is what refuses them, and it is the only thing that
      // does.
      'no-undef': 'error',
    },
  },
  {
    // Every string the engine writes for a gardener, which is the template
    // catalogue plus the held reasons and preconditions the simulator prints and
    // the diary quotes. See NO_HARDCODED_UNITS above.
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
    // Everything the phone's bundler can reach through a `/pure` export,
    // computed from the workspace rather than listed. See PURE_REACHABLE_FILES
    // above. The crop-schema and provider bans are carried forward because
    // `no-restricted-imports` replaces its options per file rather than merging.
    files: PURE_REACHABLE_FILES,
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NO_UNBUNDLABLE_CROP_SCHEMA], patterns: [NO_PHONE_BUNDLE_IO, NO_PROVIDER_SDK] },
      ],
    },
  },
  {
    // The TypeScript that writes prose a gardener reads. See NO_FOLK_MEASURES
    // above. Add a file here the moment the product speaks from a new one.
    //
    // `generate.ts` is gated whole, and not only over the gardener's half of a
    // hold. The file writes both halves: `said`, which reaches an append-only
    // diary, and `reason`, which is uncapped prose for a developer reading a
    // log. A selector narrowed to the gardener's half would have to find it by
    // the property it is written under, and the code escapes that three ways: a
    // constant declared at module scope, a `said` handed through a `HoldWords`
    // pair, and a helper that returns the sentence. A gate with three holes in
    // it has not closed the class. Whole-file holds however the sentence is
    // assembled, and what that costs is a log line having to be rephrased.
    files: [
      'packages/task-engine/src/frost-night.ts',
      'packages/task-engine/src/generate.ts',
      'packages/task-engine/src/templates.ts',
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
    // Tools and CLIs are the layer that is allowed to touch the outside
    // world, so the pure-engine rules do not apply to them.
    files: ['tools/**/*.ts', 'packages/*/src/cli.ts', 'packages/db/**/*.ts'],
    rules: {
      'no-console': 'off',
      'no-restricted-syntax': 'off',
    },
  },
  {
    // The engine's deploy-time bundler. It reports what it packaged into the
    // build log, which is the only place the two open questions about that
    // deployment get answered, so it prints. Every other rule stays on, which
    // is why this turns off one and not the block above's pair.
    files: ['apps/engine/build.ts'],
    rules: {
      'no-console': 'off',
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
    // Anything a gardener sees. See NO_HARDCODED_DESIGN_VALUES above for why
    // this is a build failure.
    //
    // `.tsx` only, on purpose: this is where drawn surfaces live. A screen that
    // needs a value the system does not define is a gap in the system, so it
    // gets taken back there rather than worked around here.
    files: ['apps/app/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...NO_WALL_CLOCK,
        ...NO_HARDCODED_DESIGN_VALUES,
        ...NO_HARDCODED_UNITS,
      ],
    },
  },
  {
    // The one control in the product that this design system does not draw, and
    // therefore the one file where a colour off the palette and a size off the
    // scale are correct rather than a defect.
    //
    // Google's branding rules fix the fill, the stroke, the ink, the radius, the
    // padding and the label metrics of the Sign in with Google button, and
    // following them is required for app verification. Three of Google's figures
    // happen to land on a token of ours and the other four land on nothing, so
    // the file states every one of them as Google's own number rather than
    // reading any of them from `@trellis/design-tokens`: a token that moved
    // would otherwise silently move a figure Google fixes.
    //
    // Only the design-value selectors come off, and only here. The wall-clock
    // ban and the hardcoded-unit ban are restated, because
    // `no-restricted-syntax` replaces its options per file rather than merging
    // them.
    files: ['apps/app/src/ui/google-button.tsx'],
    rules: {
      'no-restricted-syntax': ['error', ...NO_WALL_CLOCK, ...NO_HARDCODED_UNITS],
    },
  },
  {
    // The two edges allowed to read the wall clock: the phone's, and the
    // scheduler's. Same carve-out `tools/**` gets and for the same reason: the
    // ban is on the engine reading a clock, never on the edge that has to hand
    // it one. Every other rule stays on, which is why this restates the
    // hardcoded-unit selectors rather than turning the whole rule off.
    files: ['apps/app/src/device/clock.ts', 'apps/engine/src/clock.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...NO_HARDCODED_UNITS],
    },
  },
  {
    // The one file allowed to reach for React Native's own `Pressable`, because
    // it is the file that wraps it. See NO_UNRINGED_PRESSABLE above. Every other
    // rule stays on; only that one import is allowed back, and only here, which
    // is why the model SDK ban is restated rather than the whole rule switched
    // off: `no-restricted-imports` replaces its options per file rather than
    // merging them.
    files: ['apps/app/src/ui/pressable.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NO_LOOSE_WINDOW_WIDTH], patterns: [NO_PROVIDER_SDK] },
      ],
    },
  },
  {
    // The one file allowed to read the window's width, because it is the file
    // that turns it into the three readings a surface asks for. See
    // NO_LOOSE_WINDOW_WIDTH above. The other two bans are restated rather than
    // switched off, for the same reason the block above restates one:
    // `no-restricted-imports` replaces its options per file rather than merging
    // them.
    files: ['apps/app/src/layout/use-width.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NO_UNRINGED_PRESSABLE], patterns: [NO_PROVIDER_SDK] },
      ],
    },
  },
  {
    // The one directory in the repository that may hold a model transport,
    // which is the whole of what makes the layer above it model agnostic. See
    // NO_PROVIDER_SDK above.
    files: ['packages/agent/src/adapters/**/*.ts'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    // The TypeScript in the phone app that writes prose a gardener reads. The
    // engine's templates cover the task copy; these cover every sentence
    // around it, which is everything the app says in its own voice rather than
    // the engine's. Add a file here the moment the product speaks from a new
    // one.
    files: [
      'apps/app/src/screens/attribution-copy.ts',
      'apps/app/src/screens/build-copy.ts',
      'apps/app/src/account/google-auth.ts',
      'apps/app/src/account/profile.ts',
      'apps/app/src/account/sign-out.ts',
      'apps/app/src/crash/copy.ts',
      'apps/app/src/day/copy.ts',
      'apps/app/src/diary/copy.ts',
      'apps/app/src/entitlement/copy.ts',
      'apps/app/src/garden/copy.ts',
      'apps/app/src/garden/onboarding-copy.ts',
      'apps/app/src/garden/screen.ts',
      'apps/app/src/held/spoken.ts',
      'apps/app/src/model/drawn.ts',
      'apps/app/src/model/steps.ts',
      'apps/app/src/model/words.ts',
      'apps/app/src/notify/copy.ts',
      'apps/app/src/removal/copy.ts',
      'apps/app/src/season/copy.ts',
      'apps/app/src/sign-in/copy.ts',
      'apps/app/src/ui/copy.ts',
      'apps/app/src/you/copy.ts',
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
    files: ['**/*.mjs', '**/*.js'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    // Metro reads its own configuration through Node's CommonJS loader, so this
    // one file is CommonJS and has to be. It is build tooling rather than
    // application code.
    files: ['apps/app/metro.config.js'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    // The two files that load a module on demand, and the only two. A `require`
    // is a statement and stays where it is written; every bundler this app
    // passes through hoists an `import` above the first line of the module, so
    // a module loaded with one cannot be caught by a `try` in the file that
    // loads it.
    //
    // Named one by one rather than by a directory, because the exemption is
    // what makes an unguarded load possible and a third file wanting it is a
    // decision somebody should have to write down here. `require` is given as a
    // global for the same reason `no-undef` is on for the app at all: it is not
    // in REACT_NATIVE_GLOBALS, and it should not be anywhere else.
    files: ['apps/app/index.ts', 'apps/app/src/crash/build.ts'],
    languageOptions: { globals: { ...REACT_NATIVE_GLOBALS, require: 'readonly' } },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    // The comment bans, on over the whole repository: the files list names
    // every tree there is. '**/generated/**' is ignored because nobody
    // hand-tidies a file whose first line says DO NOT EDIT, which is the
    // condition the outside-world exception rests on. The prose a generator
    // emits lives in a string literal in the generator, and ESLint reads
    // comments and never the contents of a string, so these rules never reach
    // it in either place. It is swept by hand in the generator's own source,
    // and nothing automated will catch it if it drifts.
    files: ['apps/app/**', 'apps/engine/**', 'packages/**', 'tools/**', '*.mjs'],
    ignores: ['**/generated/**'],
    rules: {
      'comments/no-dated-comment': 'error',
      'comments/no-attributed-comment': 'error',
      'comments/no-doc-tag-comment': 'error',
    },
  },
  prettier,
);
