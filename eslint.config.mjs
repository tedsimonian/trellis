import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join, matchesGlob, relative } from 'node:path';

import eslintComments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import importX from 'eslint-plugin-import-x';
import { jsdoc } from 'eslint-plugin-jsdoc';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import { onlyFunctionJsdoc } from './tools/strip-comments/src/only-function-jsdoc.mjs';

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

const NO_UNBUNDLABLE_CROP_SCHEMA = {
  name: '@trellis/crop-schema',
  message:
    'Import @trellis/crop-schema/pure. The package root also exports the loader that reads data/crops, and Metro cannot bundle node:fs into the phone app, which is where this engine now runs.',
};

const NO_UNBUNDLABLE_LOCAL_ADVICE = {
  name: '@trellis/local-advice',
  message:
    'Import @trellis/local-advice/pure. The package root also exports the loader that reads data/local-advice, and Metro cannot bundle node:fs into the phone app.',
};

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

/**
 * Reads the path an `exports` entry names: the entry itself, or the path in its condition map.
 */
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

/**
 * Matches every Node builtin as a whole specifier. A `group` pattern would also refuse
 * `@trellis/domain`, because `domain` is a builtin and a group pattern matches a trailing path
 * segment.
 */
const nodeBuiltinSpecifierPattern = () =>
  `^(node:.+|${builtinModules.filter((name) => !name.includes(':')).join('|')})$`;

const NO_PHONE_BUNDLE_IO = {
  regex: nodeBuiltinSpecifierPattern(),
  message:
    'This file is reachable from a /pure entry point, which Metro bundles into the phone app, and Metro has no Node builtins. Either keep the I/O behind the package root entry and pass the value in, or stop importing this package root from a file the bundle reaches.',
};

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

const bansReactNativeImport = (importName, message) => ({
  name: 'react-native',
  importNames: [importName],
  message,
});

const WRAPPED_PRIMITIVES = [
  {
    ban: bansReactNativeImport(
      'Pressable',
      "Import Pressable from the app's own `ui/pressable`, which carries the design system's focus ring. React Native's own Pressable draws no focus treatment, and a control without one cannot be reached by a hardware keyboard, by switch access or by voice control.",
    ),
    allowedIn: ['apps/app/src/ui/pressable.tsx'],
  },
  {
    ban: bansReactNativeImport(
      'useWindowDimensions',
      'Ask `layout/use-width` for the reading a surface actually needs: useNavigationRail, useReadingMeasure or useRailInset. A surface that reads the window itself decides what its own width means, and the design system settles that once.',
    ),
    allowedIn: ['apps/app/src/layout/use-width.ts'],
  },
  {
    ban: bansReactNativeImport(
      'TextInput',
      "Use `TextField` from `ui/text-field`, which carries the design system's label and focus treatment. A bare TextInput draws neither.",
    ),
    allowedIn: ['apps/app/src/ui/text-field.tsx', 'apps/app/src/ui/counted-field.tsx'],
  },
  {
    ban: bansReactNativeImport(
      'KeyboardAvoidingView',
      'Use `KeyboardClear` from `ui/keyboard-clear`, which settles once how a surface lifts clear of the keyboard on an edge-to-edge window.',
    ),
    allowedIn: ['apps/app/src/ui/keyboard-clear.tsx'],
  },
  {
    ban: bansReactNativeImport(
      'BackHandler',
      'Use `useHardwareBack` or `useBackPress` from `ui/use-hardware-back`, which removes the listener when the screen goes and leaves Back to the system when there is nothing to go back to.',
    ),
    allowedIn: ['apps/app/src/ui/use-hardware-back.ts'],
  },
  {
    ban: bansReactNativeImport(
      'AppState',
      'Use `watchForeground` from `device/app-state`, so the app holds one subscription to the phone coming to the foreground.',
    ),
    allowedIn: ['apps/app/src/device/app-state.ts'],
  },
  {
    ban: bansReactNativeImport(
      'Linking',
      "Use `openLink` from `device/open-link` to open a page, or `openNotificationSettings` from `notify/settings-link` to open this app's settings.",
    ),
    allowedIn: ['apps/app/src/device/open-link.ts', 'apps/app/src/notify/settings-link.ts'],
  },
  {
    ban: bansReactNativeImport(
      'useColorScheme',
      "Use `useTheme` from `ui/use-theme`, which resolves the gardener's own choice of light, dark or the phone's. The phone's scheme alone ignores that choice.",
    ),
    allowedIn: ['apps/app/src/ui/use-theme.ts', 'apps/app/src/crash/crash-screen.tsx'],
  },
];

const NO_PRIMITIVES_WITH_A_WRAPPER = WRAPPED_PRIMITIVES.map(({ ban }) => ban);

const FILES_THAT_MAY_USE_A_PRIMITIVE = [
  ...new Set(WRAPPED_PRIMITIVES.flatMap(({ allowedIn }) => allowedIn)),
];

const APP_RUNTIME_FILES = ['apps/app/index.ts', 'apps/app/src/**/*.ts', 'apps/app/src/**/*.tsx'];

const ONLY_THE_DATA_LAYER_TALKS_TO_SUPABASE =
  'Only `apps/app/src/backend` reads or writes the account. Add a function there and import that, so the timeouts and the never-retried garden writes stay in one place.';

const NO_PROVIDER_SDK = {
  group: ['ai', '@ai-sdk/*', '@anthropic-ai/*', 'openai', '@google/*', 'cohere-ai', 'ollama'],
  message: 'No model SDK is imported anywhere.',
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

const GROUPS_EXTENDED_BY_ENTRY = new WeakMap();

const unique = (items) => [...new Set(items)];

const except = (items, exempt) => items.filter((item) => !exempt.includes(item));

/**
 * Gives a group of files its own bans, which every config block for those files extends.
 */
const fileGroup = ({ files, syntax = [], paths = [], patterns = [] }) => ({
  files,
  syntax,
  paths,
  patterns,
});

/**
 * Builds the `no-restricted-syntax` entry for a config block: the selectors every file carries,
 * those of each group it extends, and none it is exempt from. A block that sets this rule replaces
 * the whole list of every block before it, so it extends the group of every file it covers.
 */
const restrictSyntax = ({ extend = [], exempt = [] } = {}) => {
  const selectors = unique([...NO_WALL_CLOCK, ...extend.flatMap((group) => group.syntax)]);
  const entry = ['error', ...except(selectors, exempt)];
  GROUPS_EXTENDED_BY_ENTRY.set(entry, extend);
  return entry;
};

/**
 * Builds the `no-restricted-imports` entry for a config block: the specifiers every file carries,
 * those of each group it extends, and none it is exempt from. A block that sets this rule replaces
 * the whole option of every block before it, so it extends the group of every file it covers.
 */
const restrictImports = ({ extend = [], exempt = [] } = {}) => {
  const paths = unique(extend.flatMap((group) => group.paths));
  const patterns = unique([...extend.flatMap((group) => group.patterns), NO_PROVIDER_SDK]);
  const entry = ['error', { paths: except(paths, exempt), patterns: except(patterns, exempt) }];
  GROUPS_EXTENDED_BY_ENTRY.set(entry, extend);
  return entry;
};

const BANS_A_RULE_TAKES_FROM_A_GROUP = {
  'no-restricted-syntax': (group) => group.syntax,
  'no-restricted-imports': (group) => [...group.paths, ...group.patterns],
};

/**
 * Tells whether two path segments without `**` can name the same file, by matching a sample of
 * each against the other.
 */
const segmentsMayMatch = (one, other) =>
  matchesGlob(one.replaceAll('*', 'x'), other) || matchesGlob(other.replaceAll('*', 'x'), one);

const isGlobstar = (segment) => segment === '**';

/**
 * Tells whether a glob that starts with `**` can match a file the other glob matches, letting
 * the `**` take no segment or one more of the other glob.
 */
const globstarOverlaps = (startingWithGlobstar, other) =>
  globsOverlap(startingWithGlobstar.slice(1), other) ||
  globsOverlap(startingWithGlobstar, other.slice(1));

/**
 * Tells whether two globs that each still hold a segment can match a common file.
 */
const remainingGlobsOverlap = (one, other) => {
  if (isGlobstar(one[0])) return globstarOverlaps(one, other);
  if (isGlobstar(other[0])) return globstarOverlaps(other, one);
  return segmentsMayMatch(one[0], other[0]) && globsOverlap(one.slice(1), other.slice(1));
};

/**
 * Tells whether two globs, split into path segments, can match a common file.
 */
const globsOverlap = (one, other) =>
  one.length === 0 || other.length === 0
    ? [...one, ...other].every(isGlobstar)
    : remainingGlobsOverlap(one, other);

/**
 * Lists the file patterns a config block applies to: a block with no `files` applies to every file.
 */
const filesOf = (block) => block.files ?? ['**'];

const patternsOverlap = (one, other) => globsOverlap(one.split('/'), other.split('/'));

/**
 * Tells whether a later config block sets the rule extending the group for every file the group's
 * pattern names, which wins over an earlier block because flat config applies the last match.
 */
const restoredLater = ({ laterBlocks, rule, group, groupPattern }) =>
  laterBlocks.some(
    (block) =>
      GROUPS_EXTENDED_BY_ENTRY.get(block.rules?.[rule])?.includes(group) === true &&
      filesOf(block).some(
        (pattern) => pattern === groupPattern || matchesGlob(groupPattern, pattern),
      ),
  );

/**
 * Tells whether a config block can match a file of the group that no later block gives back to it.
 */
const leavesAGroupFileWithoutItsBans = ({ block, laterBlocks, rule, group }) =>
  group.files.some(
    (groupPattern) =>
      filesOf(block).some((pattern) => patternsOverlap(pattern, groupPattern)) &&
      !restoredLater({ laterBlocks, rule, group, groupPattern }),
  );

/**
 * Lists the groups whose bans for a rule a config block switches off: groups it does not extend,
 * holding a file the block can match that no later block gives back to the group.
 */
const groupsLeftWithoutTheirBans = ({ block, laterBlocks, rule, groups }) => {
  const extended = GROUPS_EXTENDED_BY_ENTRY.get(block.rules[rule]);
  return groups.filter(
    (group) =>
      !extended.includes(group) &&
      BANS_A_RULE_TAKES_FROM_A_GROUP[rule](group).length > 0 &&
      leavesAGroupFileWithoutItsBans({ block, laterBlocks, rule, group }),
  );
};

/**
 * Throws when a config block's list for a rule was not built by `restrictSyntax` or
 * `restrictImports`.
 */
const assertBuiltByAPreset = (block, rule) => {
  if (!GROUPS_EXTENDED_BY_ENTRY.has(block.rules[rule])) {
    throw new Error(
      `${rule} is set by hand in a block for ${String(filesOf(block))}. Build it with restrictSyntax or restrictImports so the bans every file carries are not switched off.`,
    );
  }
};

/**
 * Throws when a config block sets one rule's list by hand, or sets it so that it switches off a
 * group's bans for a file it can match. A block that leaves the rule unset or off passes.
 */
const assertBansBuiltByPresets = ({ block, laterBlocks, rule, groups }) => {
  if (!Array.isArray(block.rules?.[rule])) return;
  assertBuiltByAPreset(block, rule);
  const missing = groupsLeftWithoutTheirBans({ block, laterBlocks, rule, groups });
  if (missing.length > 0) {
    throw new Error(
      `${rule} in a block for ${String(filesOf(block))} does not extend the group for ${missing.map((group) => String(group.files)).join(' and ')}, so it switches off that group's bans.`,
    );
  }
};

/**
 * Throws when a config block sets a restricted-syntax or restricted-imports list that
 * `restrictSyntax` or `restrictImports` did not build, or that switches off a group's bans for a
 * file it can match, and returns the blocks otherwise.
 */
const withBansBuiltByPresets = (blocks, groups) => {
  blocks.forEach((block, index) => {
    const laterBlocks = blocks.slice(index + 1);
    for (const rule of Object.keys(BANS_A_RULE_TAKES_FROM_A_GROUP)) {
      assertBansBuiltByPresets({ block, laterBlocks, rule, groups });
    }
  });
  return blocks;
};

const GARDENER_COPY_BANS = [...NO_FOLK_MEASURES, ...NO_HARDCODED_UNITS];

const GARDENER_COPY_FILES = [
  'packages/task-engine/src/container-places.ts',
  'packages/task-engine/src/frost/frost-night.ts',
  'packages/task-engine/src/pipeline/generate.ts',
  'packages/task-engine/src/rules/*.ts',
  'packages/task-engine/src/templates.ts',
  'packages/task-engine/src/templates/*.ts',
  'packages/task-engine/src/verbs.ts',
  'packages/climate/src/frost-date-guard.ts',
  'packages/journal-tasks/src/action-name.ts',
  'apps/engine/src/copy.ts',
  'apps/engine/src/notify/copy.ts',
];

const APP_GROUP = fileGroup({ files: APP_RUNTIME_FILES, paths: NO_PRIMITIVES_WITH_A_WRAPPER });

const APP_TSX_GROUP = fileGroup({
  files: ['apps/app/**/*.tsx'],
  syntax: [...NO_HARDCODED_DESIGN_VALUES, ...GARDENER_COPY_BANS],
});

const APP_TS_GROUP = fileGroup({ files: ['apps/app/src/**/*.ts'], syntax: GARDENER_COPY_BANS });

const TASK_ENGINE_GROUP = fileGroup({
  files: ['packages/task-engine/**/*.ts'],
  syntax: NO_HARDCODED_UNITS,
  paths: [NO_UNBUNDLABLE_CROP_SCHEMA],
  patterns: [NO_ENGINE_IO],
});

const PURE_REACHABLE_GROUP = fileGroup({
  files: PURE_REACHABLE_FILES,
  paths: [NO_UNBUNDLABLE_CROP_SCHEMA, NO_UNBUNDLABLE_LOCAL_ADVICE],
  patterns: [NO_PHONE_BUNDLE_IO],
});

const GARDENER_COPY_GROUP = fileGroup({ files: GARDENER_COPY_FILES, syntax: GARDENER_COPY_BANS });

const FILE_GROUPS = [
  APP_GROUP,
  APP_TSX_GROUP,
  APP_TS_GROUP,
  TASK_ENGINE_GROUP,
  PURE_REACHABLE_GROUP,
  GARDENER_COPY_GROUP,
];

/**
 * Wraps a rule set in a config block, or in none when no file is left for it: flat config refuses
 * a block with an empty `files` list.
 */
const blocksFor = (files, rules) => (files.length === 0 ? [] : [{ files, rules }]);

const isInTaskEngine = (file) => file.startsWith('packages/task-engine/');

const bansAppliedToTheFilesAFileMayUse = (file) =>
  WRAPPED_PRIMITIVES.filter(({ allowedIn }) => allowedIn.includes(file)).map(({ ban }) => ban);

const SOURCE_TREES = [
  'apps/app/**',
  'apps/api/**',
  'apps/engine/**',
  'packages/**',
  'tools/**',
  '*.mjs',
];

const ONLY_PARAM_AND_RETURNS = 'JsdocBlock:has(JsdocTag[tag!=/^(?:param|returns)$/])';

const WARNING_TERMS = ['todo', 'fixme', 'xxx', 'hack'];

const CONFIG_BLOCKS = tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.vercel/**',
      'apps/app/android/**',
      'apps/app/ios/**',
      'native/**/build/**',
      'native/.gradle/**',
      'native/.kotlin/**',
      'packages/db/src/generated/**',
      'admin/**',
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
      'no-restricted-syntax': restrictSyntax(),
      'no-restricted-imports': restrictImports(),
      eqeqeq: ['error', 'always'],
    },
  },
  {
    ignores: APP_RUNTIME_FILES,
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: APP_RUNTIME_FILES,
    languageOptions: { globals: REACT_NATIVE_GLOBALS },
    rules: {
      'no-restricted-imports': restrictImports({ extend: [APP_GROUP] }),
      'no-undef': 'error',
    },
  },
  ...FILES_THAT_MAY_USE_A_PRIMITIVE.map((file) => ({
    files: [file],
    rules: {
      'no-restricted-imports': restrictImports({
        extend: [APP_GROUP],
        exempt: bansAppliedToTheFilesAFileMayUse(file),
      }),
    },
  })),
  {
    files: APP_RUNTIME_FILES,
    ignores: ['apps/app/src/backend/**'],
    settings: { 'import-x/resolve': { extensions: ['.ts', '.tsx', '.js'] } },
    rules: {
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: import.meta.dirname,
          zones: [
            {
              target: './apps/app',
              from: ['**/node_modules/@supabase/**', '**/node_modules/@trellis/db/**'],
              message: ONLY_THE_DATA_LAYER_TALKS_TO_SUPABASE,
            },
            {
              target: './apps/app',
              from: './apps/app/src/backend/supabase.ts',
              message: ONLY_THE_DATA_LAYER_TALKS_TO_SUPABASE,
            },
          ],
        },
      ],
    },
  },
  {
    files: TASK_ENGINE_GROUP.files,
    rules: {
      'no-restricted-syntax': restrictSyntax({ extend: [TASK_ENGINE_GROUP] }),
      'no-restricted-imports': restrictImports({ extend: [TASK_ENGINE_GROUP] }),
    },
  },
  ...blocksFor(
    PURE_REACHABLE_FILES.filter((file) => !isInTaskEngine(file)),
    {
      'no-restricted-imports': restrictImports({ extend: [PURE_REACHABLE_GROUP] }),
    },
  ),
  ...blocksFor(PURE_REACHABLE_FILES.filter(isInTaskEngine), {
    'no-restricted-imports': restrictImports({
      extend: [TASK_ENGINE_GROUP, PURE_REACHABLE_GROUP],
    }),
  }),
  {
    files: GARDENER_COPY_FILES.filter(isInTaskEngine),
    rules: {
      'no-restricted-syntax': restrictSyntax({
        extend: [TASK_ENGINE_GROUP, GARDENER_COPY_GROUP],
      }),
    },
  },
  {
    files: GARDENER_COPY_FILES.filter((file) => !isInTaskEngine(file)),
    rules: { 'no-restricted-syntax': restrictSyntax({ extend: [GARDENER_COPY_GROUP] }) },
  },
  {
    files: ['tools/**/*.ts', 'packages/*/src/cli.ts', 'packages/db/**/*.ts'],
    rules: {
      'no-console': 'off',
      'no-restricted-syntax': 'off',
    },
  },
  {
    files: ['apps/engine/build.ts'],
    rules: {
      'no-console': 'off',
    },
  },
  {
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
    files: APP_TSX_GROUP.files,
    rules: { 'no-restricted-syntax': restrictSyntax({ extend: [APP_TSX_GROUP] }) },
  },
  {
    files: APP_TS_GROUP.files,
    ignores: ['**/*.test.ts', '**/generated/**'],
    rules: { 'no-restricted-syntax': restrictSyntax({ extend: [APP_TS_GROUP] }) },
  },
  {
    files: ['apps/app/src/ui/google-button.tsx'],
    rules: {
      'no-restricted-syntax': restrictSyntax({
        extend: [APP_TSX_GROUP],
        exempt: NO_HARDCODED_DESIGN_VALUES,
      }),
    },
  },
  {
    files: ['apps/app/src/device/clock.ts', 'apps/engine/src/clock.ts', 'apps/api/src/clock.ts'],
    rules: {
      'no-restricted-syntax': restrictSyntax({ extend: [APP_TS_GROUP], exempt: NO_WALL_CLOCK }),
    },
  },
  {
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
    files: ['apps/app/metro.config.js'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    files: ['apps/app/index.ts', 'apps/app/src/crash/build.ts'],
    languageOptions: { globals: { ...REACT_NATIVE_GLOBALS, require: 'readonly' } },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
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
  {
    linterOptions: { reportUnusedDisableDirectives: 'error', reportUnusedInlineConfigs: 'error' },
  },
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

export default withBansBuiltByPresets(CONFIG_BLOCKS, FILE_GROUPS);
