import { z } from 'zod';

import type { EntryStore, SessionStore } from './contract';
import { ignoreFailure } from '../crash/log';

// iOS releases have refused a keychain value above roughly 2048 bytes, which is the figure both
// Expo's SecureStore documentation and the `createClient` JSDoc in `@supabase/supabase-js` state:
// https://docs.expo.dev/versions/latest/sdk/securestore/
const KEYCHAIN_VALUE_LIMIT_BYTES = 2_048;

const MAX_UTF8_BYTES_PER_CHARACTER = 3;

const KEYCHAIN_VALUE_HEADROOM_BYTES = 512;

const CHUNK_CHARACTERS = Math.floor(
  (KEYCHAIN_VALUE_LIMIT_BYTES - KEYCHAIN_VALUE_HEADROOM_BYTES) / MAX_UTF8_BYTES_PER_CHARACTER,
);

const MAX_CHUNKS = 64;

const MANIFEST_SUFFIX = '.manifest';

const MANIFEST_VERSION = 1;

const HIGH_SURROGATE_FIRST = 0xd800;

const HIGH_SURROGATE_LAST = 0xdbff;

const manifestSchema = z.object({
  version: z.literal(MANIFEST_VERSION),
  chunks: z.number().int().min(0).max(MAX_CHUNKS),
  characters: z.number().int().min(0),
});

type Manifest = z.infer<typeof manifestSchema>;

function manifestEntry(name: string): string {
  return `${name}${MANIFEST_SUFFIX}`;
}

function chunkEntry(name: string, index: number): string {
  return `${name}.${String(index)}`;
}

function beginsSurrogatePair(unit: number): boolean {
  return unit >= HIGH_SURROGATE_FIRST && unit <= HIGH_SURROGATE_LAST;
}

function intoChunks(value: string): readonly string[] {
  const chunks: string[] = [];
  let from = 0;

  while (from < value.length) {
    let to = Math.min(from + CHUNK_CHARACTERS, value.length);
    // iOS stores the value through a Swift `String`, which cannot hold half a surrogate pair and
    // substitutes U+FFFD; Android hands the half back unchanged.
    if (to < value.length && beginsSurrogatePair(value.charCodeAt(to - 1))) to -= 1;
    chunks.push(value.slice(from, to));
    from = to;
  }

  return chunks;
}

async function readManifest(entries: EntryStore, key: string): Promise<Manifest | null> {
  const stored = await entries.read(manifestEntry(key));
  if (stored === null) return null;

  const parsed = manifestSchema.safeParse(parseJson(stored));
  return parsed.success ? parsed.data : null;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

async function countStoredChunks(entries: EntryStore, key: string): Promise<number> {
  for (let index = 0; index < MAX_CHUNKS; index += 1) {
    if ((await entries.read(chunkEntry(key, index))) === null) return index;
  }
  return MAX_CHUNKS;
}

async function readChunked(entries: EntryStore, key: string): Promise<string | null> {
  const manifest = await readManifest(entries, key);
  if (manifest === null) return null;

  const chunks: string[] = [];
  for (let index = 0; index < manifest.chunks; index += 1) {
    const chunk = await entries.read(chunkEntry(key, index));
    if (chunk === null) return null;
    chunks.push(chunk);
  }

  const value = chunks.join('');
  return value.length === manifest.characters ? value : null;
}

async function writeChunked(entries: EntryStore, key: string, value: string): Promise<void> {
  const chunks = intoChunks(value);
  if (chunks.length > MAX_CHUNKS) {
    throw new Error(
      `A session of ${String(value.length)} characters needs ${String(chunks.length)} keystore entries, and this adapter stores at most ${String(MAX_CHUNKS)}.`,
    );
  }

  const stored = await countStoredChunks(entries, key);

  await entries.erase(manifestEntry(key));

  for (const [index, chunk] of chunks.entries()) {
    await entries.write(chunkEntry(key, index), chunk);
  }
  for (let index = stored - 1; index >= chunks.length; index -= 1) {
    await entries.erase(chunkEntry(key, index));
  }

  const manifest: Manifest = {
    version: MANIFEST_VERSION,
    chunks: chunks.length,
    characters: value.length,
  };
  await entries.write(manifestEntry(key), JSON.stringify(manifest));
}

async function eraseChunked(entries: EntryStore, key: string): Promise<void> {
  await entries.erase(manifestEntry(key));

  const stored = await countStoredChunks(entries, key);
  for (let index = stored - 1; index >= 0; index -= 1) {
    await entries.erase(chunkEntry(key, index));
  }
}

function oneAtATime(): <T>(work: () => Promise<T>) => Promise<T> {
  let last: Promise<unknown> = Promise.resolve();

  return <T>(work: () => Promise<T>): Promise<T> => {
    const next = last.then(work, work);
    last = next.catch(ignoreFailure);
    return next;
  };
}

export function chunkedStorage(entries: EntryStore): SessionStore {
  const inTurn = oneAtATime();

  return {
    getItem: async (key) => await inTurn(async () => await readChunked(entries, key)),
    setItem: async (key, value) => {
      await inTurn(async () => {
        await writeChunked(entries, key, value);
      });
    },
    removeItem: async (key) => {
      await inTurn(async () => {
        await eraseChunked(entries, key);
      });
    },
  };
}
