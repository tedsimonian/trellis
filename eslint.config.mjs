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
 * Five rule sets here are architectural rather than stylistic and are the
 * reason this file is not just the recommended presets:
 *
 * 1. `import-x/extensions` enforces the `.js` extension on every local import,
 *    which the coding standards require for ESM resolution.
 * 2. `no-restricted-imports` inside `packages/task-engine` forbids every I/O
 *    module. Plan section 11.2 makes "the task engine has no I/O" a property of
 *    the dependency graph rather than of discipline, and this is the part of
 *    that guarantee a package boundary cannot express on its own.
 * 3. `no-restricted-syntax` inside the task engine forbids folk measures in the
 *    template catalogue, per design system amendment A5, and a hardcoded unit
 *    anywhere in the package, per amendment A6. See the blocks below.
 * 4. The design-token rules in the phone app make "the design system is the
 *    source of truth for anything a user sees" a build failure rather than a
 *    standing instruction. They live in a JSON file so the same selectors that
 *    run here are the ones the test in `tools/design-sync` runs.
 * 5. `no-restricted-imports` inside the phone app refuses React Native's own
 *    `Pressable`, so every control is drawn by the one that carries the design
 *    system's focus ring. See NO_UNRINGED_PRESSABLE below.
 * 6. `no-restricted-imports` refuses every model SDK outside the one adapter
 *    directory in `packages/agent`, which is what makes "no provider is named
 *    outside one package" a build failure rather than an intention. See
 *    NO_PROVIDER_SDK below.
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
 * The scope is a named list on purpose. `packages/task-engine/src/templates.ts`
 * is the task catalogue, `packages/task-engine/src/verbs.ts` is the verb each
 * kind of job is finished with, and `packages/climate/src/frost-confidence.ts`
 * carries the one warning the product writes about a place rather than about a
 * task. `packages/task-engine/src/generate.ts` is the generator itself, which
 * became a source of gardener copy on 12 September 2026 when `HeldCandidate`
 * split into a `reason` written for a log and a `said` written for a gardener:
 * `cancelledLines` in `apps/engine/src/copy.ts` puts that `said` verbatim into
 * `diary_entries.body`, which is append-only, so a folk measure reaching it
 * cannot be taken back. The engine writes prose twice more, and both are gated
 * here as well: `apps/engine/src/copy.ts` is the two diary lines it files in its
 * own voice, and `apps/engine/src/notify/copy.ts` is every sentence a
 * notification carries. Between them and the app's own copy modules below they
 * are every string in TypeScript that a gardener reads. A repository-wide word
 * ban would fire on `prune.pinch`, which is an enum value, and on every
 * identifier that happens to contain `hand` or `can`.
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

/**
 * The hardcoded-unit ban, over the task engine and the phone app.
 *
 * Design system amendment A6: the gardener chooses their units, so no string in
 * the product may name one. A measurement reaches a person through
 * `formatMeasurement` in `@trellis/domain`, and a template slot carries the unit
 * its source used rather than the unit the sentence prints.
 *
 * Every pattern requires the unit to follow a space or a closing brace, which is
 * what lets this run over the whole of `packages/task-engine` including the
 * catalogue that has to say `unit: 'mm'` to declare which unit a slot carries. A
 * unit inside a sentence is caught; a unit named as data is not.
 *
 * The other half of A6's surface is the curated crop records, whose prose sits in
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
  'Hardcoded unit in a string the gardener reads. Design system amendment A6: the gardener chooses whether they read millimetres or inches and Celsius or Fahrenheit, so state the figure through formatMeasurement() from @trellis/domain and let a template slot carry the unit its source used. The vocabulary is packages/crop-schema/src/unit-tokens.json.';

/**
 * The I/O ban that makes "the task engine is a pure function of its context" a
 * property of the dependency graph. Plan section 11.2.
 */
const NO_ENGINE_IO = {
  group: ['node:*', 'fs', 'path', 'http', 'https', 'child_process'],
  message:
    'packages/task-engine is a pure function of an assembled context (plan section 11.2). It may not perform I/O. Move the read into the caller and pass the value in.',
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
 * What the phone app's own source may name without declaring it.
 *
 * The app runs on Hermes, which is neither a browser nor Node. Handing it
 * `globals.browser` made `localStorage`, `document` and `window.alert` lint
 * clean in app source, and `globals.node` did the same for `Buffer`,
 * `process` and `__dirname`; none of the six exists on the device, and every
 * one of them crashes in the gardener's hands. The audit of 2026-08-10 proved
 * that with a probe file, and `apps/app/app-globals.test.ts` keeps the probe
 * as a check so the hole cannot reopen.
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
  // is TS2686, "refers to a UMD global". Verified against this program, so
  // listing it here gives nothing away.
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
 * `component-controls.html` gives focus a section of its own, and the audit of
 * 2026-08-10 found no control in the app carrying a focus treatment at all.
 * `apps/app/src/ui/pressable.tsx` is that treatment, and it is a component
 * rather than a hook so that a control cannot be drawn without one. This rule is
 * the other half of that: React Native's own `Pressable` is refused everywhere
 * in app source, so a new control gets the ring by writing the import every
 * existing control already writes rather than by somebody remembering.
 */
const NO_UNRINGED_PRESSABLE = {
  name: 'react-native',
  importNames: ['Pressable'],
  message:
    "Import Pressable from the app's own `ui/pressable`, which carries the design system's focus ring. React Native's own Pressable draws no focus treatment, and a control without one cannot be reached by a hardware keyboard, by switch access or by voice control. See component-controls.html, section Focus.",
};

/**
 * The one module in the phone app that may read the window's width.
 *
 * `screens-at-every-width.html` settles what every width means once: the block
 * that carries the reading column caps at 412 and centres, and the three
 * readings a surface is allowed to ask for are in `layout/use-width.ts`. A
 * surface that read the window for itself would be deciding what its own width
 * means, which is how the space carousel came to draw a 163dp card on an
 * unfolded panel. This is the same shape as the `Pressable` ban above and it is
 * there for the same reason: one answer, reached by writing the import every
 * other surface already writes.
 */
const NO_LOOSE_WINDOW_WIDTH = {
  name: 'react-native',
  importNames: ['useWindowDimensions'],
  message:
    'Ask `layout/use-width` for the reading a surface actually needs: useNavigationRail, useReadingMeasure or useRailInset. A surface that reads the window itself decides what its own width means, and the design system settles that once. See screens-at-every-width.html, rule 1.',
};

/**
 * The phone app's own source, meaning everything Metro bundles onto the
 * device. `index.ts` is the entry point React Native registers; everything
 * else lives under `src/`.
 *
 * The rest of `apps/app`, which is `app.config.ts`, `build-env.ts`,
 * `scripts/**` and the tests beside them, genuinely runs in Node at build
 * time and keeps Node's globals.
 */
const APP_RUNTIME_FILES = ['apps/app/index.ts', 'apps/app/src/**/*.ts', 'apps/app/src/**/*.tsx'];

/**
 * The model SDKs, refused everywhere except the one directory that may hold one.
 *
 * Plan section 8.2: no model, provider or vendor SDK is named outside one
 * package, and inside that package only `src/adapters` may import a transport.
 * That boundary is the whole of what makes the layer model agnostic, and an
 * intention nothing enforces is not a boundary. `packages/agent/src/adapters`
 * is exempted below; every other file in the repository, including the rest of
 * `packages/agent`, gets this.
 *
 * The pattern rather than a name list, because a provider package is added to
 * the ecosystem every few weeks and a list would be out of date before it was
 * reviewed. `ai` itself is named because it carries the gateway provider.
 */
const NO_PROVIDER_SDK = {
  group: ['ai', '@ai-sdk/*', '@anthropic-ai/*', 'openai', '@google/*', 'cohere-ai', 'ollama'],
  message:
    'A model SDK may only be imported inside packages/agent/src/adapters. Everything above that boundary names a purpose and never a model or a transport: see plan section 8.2 and packages/agent/README.md.',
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

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.turbo/**',
      'apps/curator/dist/**',
      // The engine's serverless entry, bundled at deploy time by
      // `apps/engine/build.ts`. Its source is `apps/engine/src/handler.ts` and
      // that is what these rules are for.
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
      'no-restricted-imports': ['error', { patterns: [NO_PROVIDER_SDK] }],
      eqeqeq: ['error', 'always'],
    },
  },
  {
    // Node's globals, for everything that runs in Node: the tools, the CLIs,
    // the probe harness, the configuration files, and the build-time half of
    // the phone app. Stated as an exclusion rather than a file list because
    // Node is the default here and the device is the exception.
    //
    // Flat config merges `languageOptions.globals` rather than replacing it,
    // so a later block cannot take these away again. Withholding them from the
    // app's runtime source is the only way it gets `no-undef` on `process` and
    // `Buffer`, which is half of what finding 5 of the 2026-08-10 audit asked
    // for.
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
    // The engine's own test files are the exception, and only to the second
    // rule. The helper loads the real crop records off disk so the tests run
    // against curated data rather than a stub, which is what the package root
    // is for; none of it is bundled into anything.
    files: ['packages/task-engine/**/*.test.ts', 'packages/task-engine/**/*.test-helper.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [NO_ENGINE_IO, NO_PROVIDER_SDK] }],
    },
  },
  {
    // The TypeScript that writes prose a gardener reads. See NO_FOLK_MEASURES
    // above. Add a file here the moment the product speaks from a new one.
    //
    // `generate.ts` is gated whole, and not only over the gardener's half of a
    // hold. The file writes both halves: `said`, which reaches an append-only
    // diary, and `reason`, which is uncapped prose for a developer reading
    // `pnpm simulate`. A selector narrowed to the gardener's half would have to
    // find it by the property it is written under, and today's code already
    // escapes that three ways: a constant declared at module scope, a `said`
    // handed through a `HoldWords` pair, and a helper that returns the sentence.
    // A gate with three holes in it has not closed the class, and closing them
    // would mean a rule that only holds while somebody remembers to write the
    // sentence inline. Whole-file holds however the sentence is assembled.
    //
    // What that costs is a log line having to be rephrased, and the whole
    // package has already paid the same price without a suppression: the block
    // above applies NO_HARDCODED_UNITS to every file under
    // `packages/task-engine`, log prose included, and there is no
    // `eslint-disable` anywhere in the package. No literal in this file trips
    // the folk vocabulary today either.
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
    // Tools, CLIs and the probe harness are the layer that is allowed to touch
    // the outside world, so the pure-engine rules do not apply to them.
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
          // `.test-helper` and `.harness` are compound basenames, not file
          // extensions. The rule reads either as one because it cannot resolve
          // an extensionless TypeScript path and so falls back to the specifier
          // itself, which is why it is told here that the suffix governs
          // nothing. Every real extension on a local import is still refused.
          //
          // A stand-in is named by a test and by nothing else, which
          // `apps/app/harness-inertness.test.ts` is the gate for: a real module
          // that reached one would put it in every bundle whatever the harness
          // flag said.
          pattern: { 'test-helper': 'ignorePackages', harness: 'ignorePackages' },
        },
      ],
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
    // happen to land on a token of ours at the scale the captain chose and the
    // other four land on nothing, so the file states every one of them as
    // Google's own number rather than reading any of them from
    // `@trellis/design-tokens`: a token that moved would otherwise silently move
    // a figure Google fixes. `apps/app/src/ui/google-button.tsx` carries the
    // whole of the reasoning, and the design system states it in a section of
    // `screens-sign-in.html` called "The one control this system does not own".
    //
    // Only the design-value selectors come off, and only here. The wall-clock
    // ban and the hardcoded-unit ban are restated, because
    // `no-restricted-syntax` replaces its options per file rather than merging
    // them.
    //
    // The control's own drawn test is named beside it, because its fixture is
    // Google's published specification rather than a token: writing those
    // figures out is what makes the test fail when somebody moves one.
    // `**/*.test.ts` already lifts these rules for the pure suite and does not
    // match a `.tsx`.
    files: ['apps/app/src/ui/google-button.tsx', 'apps/app/src/ui/google-button.test.tsx'],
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
    files: ['apps/app/src/clock.ts', 'apps/engine/src/clock.ts'],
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
    // engine's templates cover the task copy; these cover everything around it,
    // which is the window bar's slack, the counted line, the quiet day, what the
    // app says when it cannot check the weather, every sentence the diary files,
    // every sentence the Garden tab writes about a container's size, everything
    // the season sheet says around the jobs on it, what the You tab states about
    // the garden's own place and how the product reaches the gardener, what the
    // first surface anybody sees promises, every sentence the seven steps
    // between that surface and a garden say, what the agent says when a
    // gardener reaches what their plan holds, every sentence the product says
    // about a job the engine decided not to raise, and what the phone's own
    // notification list calls each of the three channels, which is prose the
    // product writes and a screen it does not draw, every word the product says
    // before it takes something out of a garden or ends an account, what it says
    // on the one morning it could not start at all, which version of itself the
    // Account screen names, and the one credit that screen states for the
    // weather the whole product is planned against.
    files: [
      'apps/app/src/attribution-copy.ts',
      'apps/app/src/build-copy.ts',
      'apps/app/src/crash/copy.ts',
      'apps/app/src/day/copy.ts',
      'apps/app/src/diary/copy.ts',
      'apps/app/src/entitlement/copy.ts',
      'apps/app/src/garden/copy.ts',
      'apps/app/src/held/spoken.ts',
      'apps/app/src/notify/copy.ts',
      'apps/app/src/onboarding/copy.ts',
      'apps/app/src/removal/copy.ts',
      'apps/app/src/season/copy.ts',
      'apps/app/src/sign-in/copy.ts',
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
    // The other exception, and the only import in the app that may name a file.
    // A visual-harness stand-in is resolved in place of the module beside it, so
    // it needs one way of asking for that module which the resolver will not
    // redirect back to itself. Naming the file is that way, and it is the whole
    // rule: `metro.config.js` redirects an extensionless request and never one
    // that carries an extension. Writing the rule against the request rather
    // than against the importing file is load bearing, because Metro caches a
    // resolution under the importing file's directory rather than the file. See
    // the note on `namesItsOwnFile`.
    files: ['apps/app/**/*.harness.ts', 'apps/app/**/*.harness.tsx'],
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
    // loads it. That was measured on 1 September 2026 and `apps/app/index.ts`
    // carries the whole reading; `apps/app/entry-defers-the-app.test.ts` fails
    // the day the entry's own load moves back above its `try`.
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
  prettier,
);
