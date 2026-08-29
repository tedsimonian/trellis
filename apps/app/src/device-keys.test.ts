import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import * as registry from './device-keys';
import {
  ACCOUNT_CITY_KEY,
  ANALYTICS_INSTALLATION_KEY,
  ANSWER_LOG_KEY,
  AWAY_KEY,
  BRIGHT_LIGHT_KEY,
  DEVICE_KEYS,
  GARDEN_IDENTITIES_KEY,
  GARDENER_KEYS,
  MEASURED_CELLS_KEY,
  OUTBOX_KEY,
  SEASON_KEY,
  THEME_CHOICE_KEY,
  UNIT_PREFERENCES_KEY,
  UNIT_PRESS_KEY,
  forgetGardenerState,
} from './device-keys';

/**
 * That the registry really is every key, proved against the app's own source
 * rather than asserted.
 *
 * A list of keys kept beside a sign-out is only worth having if it cannot fall
 * behind the stores. Restating the four keys of the walkthrough of 2026-08-17
 * here would prove nothing about a fifth, so this suite reads the source Metro
 * bundles and refuses two things: a key written anywhere but the registry, and a
 * store reaching device storage with something the registry has not classified.
 *
 * It is the same shape `app-globals.test.ts` and `import-bans.test.ts` are in.
 * The rule is held up by a gate rather than by somebody remembering it.
 */

/** The app's own source, which is what Metro puts on the device. */
const SOURCE_ROOT = import.meta.dirname;

/** The one file allowed to hold a key, which is the registry itself. */
const REGISTRY_FILE = 'device-keys.ts';

/**
 * A key literal, which is anything in this product's own namespace.
 *
 * Deliberately loose about what follows the prefix: the point is to catch a key
 * written somewhere new, and a key with an unexpected shape is exactly the case
 * worth catching.
 */
const KEY_LITERAL = /'trellis\.[\w.-]+'/gu;

/** What a store passes to `AsyncStorage`, which has to be a name and not a literal. */
const STORAGE_CALL = /AsyncStorage\.(?:getItem|setItem|removeItem)\(([\w$]*)/gu;

/**
 * Every source file under the app, in no particular order.
 *
 * @param directory - Where to start.
 * @returns Every `.ts` and `.tsx` file below it, as absolute paths.
 */
function sourceFilesUnder(directory: string): readonly string[] {
  const found: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      found.push(...sourceFilesUnder(full));
    } else if (/\.tsx?$/u.test(entry.name)) {
      found.push(full);
    }
  }
  return found;
}

/**
 * Whether a file is one of the app's real modules.
 *
 * A test states keys to assert about them, and a `.harness.` module is a
 * stand-in Metro resolves only under the visual harness flag, so neither is a
 * store this rule is about. `generated/` is written by `tools/season-seed` and
 * holds a season rather than a key.
 *
 * @param file - An absolute path.
 * @returns Whether the rule applies to it.
 */
function isRealModule(file: string): boolean {
  const name = path.basename(file);
  if (name.includes('.test.') || name.includes('.harness.')) return false;
  if (name.includes('.test-helper.')) return false;
  return !file.includes(`${path.sep}generated${path.sep}`);
}

/** Every real module of the app, with its text. */
const MODULES: readonly { readonly name: string; readonly text: string }[] = sourceFilesUnder(
  SOURCE_ROOT,
)
  .filter(isRealModule)
  .map((file) => ({
    name: path.relative(SOURCE_ROOT, file),
    text: readFileSync(file, 'utf8'),
  }));

/**
 * Every match of a pattern in a file, as the captured text.
 *
 * @param text - The file.
 * @param pattern - What to look for, with the global flag set.
 * @param group - Which capture to take, or 0 for the whole match.
 * @returns What was found.
 */
function matchesIn(text: string, pattern: RegExp, group: number): readonly string[] {
  return [...text.matchAll(pattern)].map((match) => match[group] ?? '');
}

/**
 * The two files that pass a key they were handed rather than one they named.
 *
 * Named here rather than derived, because each is an exception with its own
 * reason and a rule that discovered its own exceptions would excuse the next
 * one too.
 */
const HANDED_A_KEY: ReadonlySet<string> = new Set(['session/store.ts', 'device-store.ts']);

/**
 * The one module that names a key and is not a store.
 *
 * `garden/harness-garden-asked.ts` holds the flag the visual harness writes to
 * say which fixture garden to draw. It is not a `.harness.` module because it is
 * not a stand-in: it is the shared half three stand-ins read, and it has to sit
 * outside all three of them because the garden's own stand-in reaches the clock's
 * through the real hook between them. Nothing in the app imports it, which
 * `harness-inertness.test.ts` is the gate on, so the key it names is never
 * written on a phone and there is nothing for a sign-out to forget.
 */
const HARNESS_ONLY: ReadonlySet<string> = new Set([path.join('garden', 'harness-garden-asked.ts')]);

/**
 * The names the registry exports a key under.
 *
 * Read off the module rather than typed here, so a store importing a seventh
 * constant is covered on the day that constant is declared.
 */
const REGISTERED_NAMES: ReadonlySet<string> = new Set(
  Object.entries(registry)
    .filter(([, value]) => typeof value === 'string' && value.startsWith('trellis.'))
    .map(([name]) => name),
);

describe('the registry against the app source', () => {
  it('finds the app source it is meant to be reading', () => {
    // A walk that found nothing would make every claim below vacuously true,
    // which is the one way a source-reading gate fails silently.
    expect(MODULES.length).toBeGreaterThan(50);
    expect(MODULES.map((module) => module.name)).toContain(REGISTRY_FILE);
  });

  it('is the only file in the app that names a key', () => {
    const elsewhere = MODULES.filter(
      (module) =>
        module.name !== REGISTRY_FILE &&
        !HARNESS_ONLY.has(module.name) &&
        matchesIn(module.text, KEY_LITERAL, 0).length > 0,
    ).map((module) => module.name);

    // A key written in place is a key the sign-out never hears about, which is
    // exactly how the four keys of the walkthrough came to survive one.
    expect(elsewhere).toStrictEqual([]);
  });

  it('classifies every key it declares', () => {
    const declared = matchesIn(
      MODULES.find((module) => module.name === REGISTRY_FILE)?.text ?? '',
      KEY_LITERAL,
      0,
    ).map((literal) => literal.slice(1, -1));

    // Declared and classified are one act. A constant added here without a line
    // in `DEVICE_KEYS` is a key whose owner nobody has decided.
    expect([...new Set(declared)].sort()).toStrictEqual(
      DEVICE_KEYS.map((entry) => entry.key).sort(),
    );
  });

  it('is where every store reaching device storage takes its key from', () => {
    const unregistered = MODULES.flatMap((module) =>
      matchesIn(module.text, STORAGE_CALL, 1)
        .filter((name) => !REGISTERED_NAMES.has(name))
        .map((name) => `${module.name} passes ${name}`),
    );

    // Two files pass a key they were handed rather than one they named, and
    // both read as what they are. `session/store.ts` is handed the session's
    // key by `supabase.auth`, which names it rather than this app.
    // `device-store.ts` is handed each key by the rule below, which is the
    // registry itself.
    expect(
      unregistered.filter((where) => !HANDED_A_KEY.has(where.split(' ')[0] ?? '')),
    ).toStrictEqual([]);
  });

  it('names every constant it exports in the list', () => {
    // The other half of the same claim: the scan above proves nothing is
    // declared elsewhere, and this proves nothing declared here is left out of
    // the list the sign-out reads.
    expect([...REGISTERED_NAMES].length).toBe(DEVICE_KEYS.length);
    expect(
      [
        ACCOUNT_CITY_KEY,
        ANALYTICS_INSTALLATION_KEY,
        ANSWER_LOG_KEY,
        AWAY_KEY,
        BRIGHT_LIGHT_KEY,
        GARDEN_IDENTITIES_KEY,
        MEASURED_CELLS_KEY,
        OUTBOX_KEY,
        SEASON_KEY,
        THEME_CHOICE_KEY,
        UNIT_PREFERENCES_KEY,
        UNIT_PRESS_KEY,
      ]
        .slice()
        .sort(),
    ).toStrictEqual(DEVICE_KEYS.map((entry) => entry.key).sort());
  });
});

describe('forgetGardenerState', () => {
  it('clears every gardener key and nothing else', async () => {
    const held = new Set(DEVICE_KEYS.map((entry) => entry.key));

    await forgetGardenerState(async (key) => {
      await Promise.resolve();
      held.delete(key);
    });

    // The three handset keys, and only those: what palette the gardener asked
    // for, whether the light may overrule them, and the name this installation
    // is measured under are all facts about this phone rather than about
    // whoever is signed in on it. The third is the one that has to survive for
    // a reason beyond convenience: clearing it would mint a fresh name on the
    // next sign-in, so one phone would read as two and a measurement of how
    // many installations there are would count sign-outs instead.
    expect([...held].sort()).toStrictEqual(
      [ANALYTICS_INSTALLATION_KEY, BRIGHT_LIGHT_KEY, THEME_CHOICE_KEY].sort(),
    );
  });

  it('carries the keys the walkthrough of 2026-08-17 found surviving', () => {
    // Named rather than counted, because these are the finding itself: a season,
    // a diary, a set of answers and the sending bookkeeping, all shown to
    // whoever signed in next. What the gardener owns was a key of its own until
    // 20 August 2026 and is now on the plantings, so it leaves inside the
    // season rather than beside it.
    expect(GARDENER_KEYS).toContain(SEASON_KEY);
    expect(GARDENER_KEYS).toContain(ANSWER_LOG_KEY);
    expect(GARDENER_KEYS).toContain(OUTBOX_KEY);
  });

  it('does not stop at a key the store refuses', async () => {
    const held = new Set(GARDENER_KEYS);

    await forgetGardenerState(async (key) => {
      await Promise.resolve();
      if (key === SEASON_KEY) throw new Error('Storage refused');
      held.delete(key);
    });

    expect([...held]).toStrictEqual([SEASON_KEY]);
  });
});
