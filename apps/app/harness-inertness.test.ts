import { Buffer } from 'node:buffer';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * That the visual harness reaches nothing a shipped build carries, proved
 * against the app's own source rather than asserted.
 *
 * `metro.config.js` swaps a `x.harness.ts` in for the `x.ts` beside it under
 * `TRELLIS_VISUAL_HARNESS` and never otherwise, so a stand-in is out of a
 * released bundle's reach by construction. That holds only while nothing in the
 * app reaches one by name, which is what this file refuses.
 *
 * Two of the stand-ins are newer and heavier than the rest and are why this
 * suite exists. `harness-device-storage.harness.ts` puts a synthetic
 * `localStorage` on the global object, and `session/store.harness.ts` hands
 * `supabase.auth` a session nobody signed in for. Neither may ever be in a
 * bundle a gardener installs, and neither is reachable off the flag: the seam
 * beside the first installs nothing, and no real module names either.
 *
 * The ordering claim is here for the same reason. A stand-in reads storage while
 * its own module body runs, so the store has to be in place before the first of
 * them is imported, and `index.ts` is where that is decided.
 *
 * It is a pure test: it reads source and imports none of it, which is the same
 * shape `device-keys.test.ts` and `app-globals.test.ts` are in.
 */

/** The app package, which is this file's own directory. */
const APP_ROOT = import.meta.dirname;

/** The app's own source, which is what Metro puts on the device. */
const SOURCE_ROOT = path.join(APP_ROOT, 'src');

/** The entry point React Native registers, and the one file that names the seam. */
const ENTRY_FILE = 'index.ts';

/** The seam a shipped build gets, which installs nothing. */
const SEAM = 'harness-device-storage';

/** The stand-in that installs the store, resolved in the seam's place under the flag. */
const STORE_STAND_IN = path.join(SOURCE_ROOT, `${SEAM}.harness.ts`);

/** The stand-in that holds a session in memory. */
const SESSION_STAND_IN = path.join(SOURCE_ROOT, 'session', 'store.harness.ts');

/** Where the onboarding gate's own key is stated. */
const SEASON_STAND_IN = path.join(SOURCE_ROOT, 'use-season.harness.tsx');

/** A local import, however it was written. */
const IMPORT_SPECIFIER = /(?:from|import)\s+'(\.[^']+)'/gu;

/** An import line, which is what the first one of has to be. */
const IMPORT_LINE = /^import\b/u;

/** A key literal in this product's own namespace. */
const KEY_LITERAL = /'(trellis\.[\w.-]+)'/u;

/** How the stub token's payload is found, which is by the name it is stated under. */
const STUB_PAYLOAD = /STUB_TOKEN_PAYLOAD\s*=\s*'([\w-]+)'/u;

/**
 * Every source file under a directory, in no particular order.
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
 * A stand-in reaching another stand-in is the harness talking to itself, and a
 * test states what it is about, so neither is a bundle this rule is about.
 *
 * @param file - An absolute path.
 * @returns Whether the rule applies to it.
 */
function isRealModule(file: string): boolean {
  const name = path.basename(file);
  return !name.includes('.test.') && !name.includes('.harness.');
}

/** Every real module Metro would bundle, with its text. */
const MODULES: readonly { readonly name: string; readonly text: string }[] = [
  path.join(APP_ROOT, ENTRY_FILE),
  ...sourceFilesUnder(SOURCE_ROOT),
]
  .filter(isRealModule)
  .map((file) => ({ name: path.relative(APP_ROOT, file), text: readFileSync(file, 'utf8') }));

/**
 * What a file imports, as the specifiers it wrote.
 *
 * @param text - The file.
 * @returns Every local specifier in it.
 */
function importsIn(text: string): readonly string[] {
  return [...text.matchAll(IMPORT_SPECIFIER)].map((match) => match[1] ?? '');
}

/** The entry point, which decides what is imported first. */
const ENTRY = readFileSync(path.join(APP_ROOT, ENTRY_FILE), 'utf8');

/**
 * The key a file states, which is the first one it names.
 *
 * @param file - An absolute path.
 * @returns The key.
 */
function keyStatedIn(file: string): string {
  return KEY_LITERAL.exec(readFileSync(file, 'utf8'))?.[1] ?? '';
}

describe('the app source this suite reads', () => {
  it('is the source it is meant to be reading', () => {
    // A walk that found nothing would make every claim below vacuously true,
    // which is the one way a source-reading gate fails silently.
    expect(MODULES.length).toBeGreaterThan(50);
    expect(MODULES.map((module) => module.name)).toContain(ENTRY_FILE);
  });
});

describe('what a shipped bundle can reach', () => {
  it('names no stand-in anywhere in the app', () => {
    const reaching = MODULES.filter((module) =>
      importsIn(module.text).some((specifier) => specifier.includes('.harness')),
    ).map((module) => module.name);

    // A real module importing a stand-in by name would put it in every bundle,
    // flag or no flag, which is the one way the swap in `metro.config.js` can be
    // got round.
    expect(reaching).toStrictEqual([]);
  });

  it('installs nothing from the seam the entry point imports', () => {
    const seam = MODULES.find((module) => module.name === path.join('src', `${SEAM}.ts`));

    // The whole of a shipped build's copy is its comment. A synthetic
    // `localStorage` on a released app's global object is a browser API that
    // something later feature-detects and believes, so this file is held to
    // having no code in it at all rather than to not having that one line.
    expect(seam?.text.replace(/\/\*[\s\S]*?\*\//gu, '').trim()).toBe('export {};');
  });
});

describe('the order the entry point imports in', () => {
  it('reaches the store before anything that reads it', () => {
    const first = ENTRY.split('\n').find((line) => IMPORT_LINE.test(line));

    // Imports evaluate in order and a stand-in reads storage while its own
    // module body runs, so anything above this line wins the race and anything
    // below it loses.
    expect(first).toBe(`import './src/${SEAM}';`);
  });
});

describe('the mark the store is seeded with', () => {
  it('is the one the onboarding gate reads', () => {
    const gate = keyStatedIn(SEASON_STAND_IN);

    // Asserted to exist before it is compared, because a file that stopped
    // stating a key at all would otherwise make this claim vacuously true.
    expect(gate).toMatch(/^trellis\.harness\./u);

    // Restated in the store rather than imported, because importing it would
    // evaluate a stand-in's whole module graph before the store exists. This is
    // what stops the two copies drifting apart.
    expect(keyStatedIn(STORE_STAND_IN)).toBe(gate);
  });
});

describe('the session held on a phone', () => {
  it('carries a token the auth client can decode', () => {
    const source = readFileSync(SESSION_STAND_IN, 'utf8').replace(/\n\s*/gu, '');
    const payload = STUB_PAYLOAD.exec(source)?.[1] ?? '';
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;

    // The file states the decoded object in its own comment, and a literal
    // nobody can read is only as good as the gate that reads it.
    expect(claims['sub']).toBe('00000000-0000-4000-8000-000000000000');
    expect(claims['role']).toBe('authenticated');
    expect(claims['aud']).toBe('authenticated');
    expect(claims['exp']).toBe(4_102_444_800);
  });
});
