import { z } from 'zod';

import type { EntryStore, SessionStore } from './contract';

/**
 * A session store built out of small entries, because the phone's keystore
 * refuses a large one.
 *
 * The captain's decision of 2026-08-10 moved the Supabase session out of
 * ordinary app storage, where the refresh token is a long-lived bearer
 * credential sitting in the clear, and into the phone's keystore. The keystore
 * will not take a whole session in one entry, so this splits it and puts it back
 * together. That is the entire job of this file, and it names no platform: the
 * entries it writes to are handed in.
 *
 * Four properties are what make it safe, and each one is written against a way
 * a session goes wrong rather than against a way it works.
 *
 * - **A read is all or nothing.** Half a session is not a smaller session, it is
 *   a corrupt one. A missing chunk, or a total length that disagrees with the
 *   manifest, reports no session at all.
 * - **A write replaces.** A shorter session deletes the chunks a longer one left
 *   behind, so a read can never reassemble the tail of the session before it.
 * - **A removal removes everything.** Signing out sweeps every chunk, including
 *   any an interrupted write orphaned.
 * - **An interrupted write leaves nothing readable.** The manifest is deleted
 *   first and written last, so at no point between them does a read find one.
 *   The cost of that ordering is that a write interrupted halfway loses the
 *   session and the gardener signs in again. That is the right way round: the
 *   platform offers no transaction, and the alternative to signing in again is
 *   an app holding a session made of two different ones.
 *
 * **The chunks are always a contiguous run from zero, and that is load bearing.**
 * It is what lets a sweep stop at the first gap rather than probe to the
 * ceiling. Filling goes upward from zero and deleting goes downward from the
 * top, so an interruption at any point leaves a shorter run rather than a run
 * with a hole in it.
 */

/**
 * The largest value one keychain entry is known to take, in bytes.
 *
 * Apple publishes no figure, so this is the number both of the sources this app
 * already depends on state. Expo's SecureStore documentation says iOS releases
 * have refused values above roughly 2048 bytes, and the `createClient` JSDoc in
 * `@supabase/supabase-js` says "SecureStore does not support values larger than
 * 2048 bytes" in its own React Native example. It is also the figure the
 * captain's decision names.
 */
const KEYCHAIN_VALUE_LIMIT_BYTES = 2_048;

/**
 * The most bytes UTF-8 spends on one UTF-16 code unit.
 *
 * Three. A code point from U+0800 to U+FFFF is one code unit and three bytes,
 * which is the worst case; a code point above U+FFFF is four bytes but two code
 * units, so it costs two bytes per unit. So a string's `length` times this is an
 * upper bound on its encoded size, whatever is in it, and no encoder has to run
 * to find that out.
 */
const MAX_UTF8_BYTES_PER_CHARACTER = 3;

/**
 * How much of the entry limit is deliberately left unused, in bytes.
 *
 * A quarter of it. The limit is quoted for the value, but an entry also carries
 * its own key and whatever the platform wraps around the pair, and the figure
 * itself is reported as approximate rather than exact. Sizing a chunk to the
 * limit would make the difference between a session that stores and one that
 * does not depend on how long the Supabase project reference is.
 */
const KEYCHAIN_VALUE_HEADROOM_BYTES = 512;

/**
 * How many characters go in one chunk.
 *
 * Derived rather than chosen, which is why the arithmetic is here instead of the
 * answer: a chunk of this many characters cannot exceed the limit less the
 * headroom however it is encoded. It comes out at 512 characters, so a full
 * chunk occupies at most 1536 bytes of a 2048-byte entry.
 */
const CHUNK_CHARACTERS = Math.floor(
  (KEYCHAIN_VALUE_LIMIT_BYTES - KEYCHAIN_VALUE_HEADROOM_BYTES) / MAX_UTF8_BYTES_PER_CHARACTER,
);

/**
 * The most chunks one value may occupy.
 *
 * 64, which is 32768 characters, roughly eight times the largest Supabase
 * session this project has measured. Two things need a ceiling rather than a
 * count: the sweep that hunts for chunks an interrupted write orphaned has to
 * stop somewhere, and a value too large for this adapter has to fail at the
 * write rather than quietly become unreadable later.
 */
const MAX_CHUNKS = 64;

/**
 * The suffix on the entry that records how a value was split.
 *
 * A word rather than a number, so it can never collide with a chunk's name. It
 * also keeps the manifest off the bare key, which matters when the store being
 * chunked and the store being migrated away from are the same one: on the web
 * both are `localStorage`, and a manifest written on top of the old plain value
 * would destroy the thing being migrated.
 */
const MANIFEST_SUFFIX = '.manifest';

/** The manifest format this adapter writes, and the only one it will read back. */
const MANIFEST_VERSION = 1;

/** The first code unit of a surrogate pair. */
const HIGH_SURROGATE_FIRST = 0xd800;

/** The last code unit that can begin a surrogate pair. */
const HIGH_SURROGATE_LAST = 0xdbff;

/**
 * What the manifest says, and the gate every read passes through.
 *
 * Anything that does not match is treated as no session rather than as an
 * error, which is the same answer a missing chunk gets and for the same reason:
 * the app can always sign in again, and it can do nothing at all with half a
 * session. A manifest from a future format falls out here too, because the
 * version is a literal.
 */
const manifestSchema = z.object({
  version: z.literal(MANIFEST_VERSION),
  chunks: z.number().int().min(0).max(MAX_CHUNKS),
  characters: z.number().int().min(0),
});

type Manifest = z.infer<typeof manifestSchema>;

/**
 * @param name - The session key.
 * @returns The entry that holds its manifest.
 */
function manifestEntry(name: string): string {
  return `${name}${MANIFEST_SUFFIX}`;
}

/**
 * @param name - The session key.
 * @param index - Which chunk, counting from zero.
 * @returns The entry that holds that chunk.
 */
function chunkEntry(name: string, index: number): string {
  return `${name}.${String(index)}`;
}

/**
 * @param unit - A UTF-16 code unit.
 * @returns Whether it begins a surrogate pair rather than standing alone.
 */
function beginsSurrogatePair(unit: number): boolean {
  return unit >= HIGH_SURROGATE_FIRST && unit <= HIGH_SURROGATE_LAST;
}

/**
 * Splits a value into chunks that fit an entry, never through a surrogate pair.
 *
 * The surrogate rule is not tidiness. A code point above U+FFFF is two code
 * units, and a slice between them leaves half a pair at the end of one chunk and
 * half at the start of the next. Android hands those back unchanged, but iOS
 * stores the value through a Swift `String`, which cannot hold half a pair and
 * substitutes U+FFFD. The value then returns at exactly the length the manifest
 * recorded and with the wrong characters in it, which is the one corruption the
 * length check cannot see. One emoji in a Google display name is enough to reach
 * it.
 *
 * @param value - The whole value.
 * @returns Its chunks, in order. Empty for an empty value.
 */
function intoChunks(value: string): readonly string[] {
  const chunks: string[] = [];
  let from = 0;

  while (from < value.length) {
    let to = Math.min(from + CHUNK_CHARACTERS, value.length);
    // Only when there is a next chunk for the pair's other half to join. At the
    // very end of the value there is nothing to split.
    if (to < value.length && beginsSurrogatePair(value.charCodeAt(to - 1))) to -= 1;
    chunks.push(value.slice(from, to));
    from = to;
  }

  return chunks;
}

/**
 * @param entries - Where the chunks live.
 * @param key - The session key.
 * @returns The manifest, or null where there is none or it does not read.
 */
async function readManifest(entries: EntryStore, key: string): Promise<Manifest | null> {
  const stored = await entries.read(manifestEntry(key));
  if (stored === null) return null;

  const parsed = manifestSchema.safeParse(parseJson(stored));
  return parsed.success ? parsed.data : null;
}

/**
 * @param text - Whatever was in the manifest entry.
 * @returns What it parses to, or undefined where it is not JSON at all.
 */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Counts the chunks actually on the device, whatever the manifest claims.
 *
 * Reads only, so it is safe to call before a write that is about to invalidate
 * the manifest. It stops at the first gap, which is sound because the run is
 * always contiguous from zero: see the note at the top of this file.
 *
 * @param entries - Where the chunks live.
 * @param key - The session key.
 * @returns How many chunks are stored, up to the ceiling.
 */
async function countStoredChunks(entries: EntryStore, key: string): Promise<number> {
  for (let index = 0; index < MAX_CHUNKS; index += 1) {
    if ((await entries.read(chunkEntry(key, index))) === null) return index;
  }
  return MAX_CHUNKS;
}

/**
 * Reassembles a value, or reports that there is not a whole one.
 *
 * @param entries - Where the chunks live.
 * @param key - The session key.
 * @returns The value, or null where any part of it is missing or disagrees.
 */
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
  // The length is the only thing that would notice a chunk the platform
  // truncated or replaced rather than lost, which is the failure the entry limit
  // itself creates.
  return value.length === manifest.characters ? value : null;
}

/**
 * Replaces whatever was stored under a key.
 *
 * The order is the whole of the crash safety, and each step earns its place.
 * The count is taken first, while reading is still free of consequence. The
 * manifest goes next, which is the moment the old session stops being readable.
 * The chunks are then filled from zero and the surplus deleted from the top, so
 * the run stays contiguous whenever this stops. The new manifest is written
 * last, and until it lands the key holds no session at all.
 *
 * @param entries - Where the chunks live.
 * @param key - The session key.
 * @param value - The whole value.
 * @throws {Error} When the value needs more chunks than the ceiling allows.
 */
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

/**
 * Leaves nothing of a session on the device.
 *
 * The manifest goes first, so the session stops being readable before the
 * chunks start disappearing. The sweep counts what is really there rather than
 * trusting the manifest it just deleted, which is what collects chunks an
 * interrupted write orphaned.
 *
 * @param entries - Where the chunks live.
 * @param key - The session key.
 */
async function eraseChunked(entries: EntryStore, key: string): Promise<void> {
  await entries.erase(manifestEntry(key));

  const stored = await countStoredChunks(entries, key);
  for (let index = stored - 1; index >= 0; index -= 1) {
    await entries.erase(chunkEntry(key, index));
  }
}

/**
 * Puts one piece of work at a time through a queue.
 *
 * Every guarantee above is stated over a sequence of entry writes, and two
 * sequences interleaved would break all of them at once: two writes racing could
 * commit one session's manifest over another session's chunks. The auth client
 * does serialise its own storage access, but a property this file promises
 * should not rest on a caller keeping a promise it never made.
 *
 * A failure does not stop the queue. The next piece of work runs whether the one
 * before it resolved or rejected, and the rejection still reaches its own
 * caller.
 *
 * @returns A function that runs work after everything already queued.
 */
function oneAtATime(): <T>(work: () => Promise<T>) => Promise<T> {
  let last: Promise<unknown> = Promise.resolve();

  return <T>(work: () => Promise<T>): Promise<T> => {
    const next = last.then(work, work);
    last = next.catch(() => undefined);
    return next;
  };
}

/**
 * A session store that spreads each value across as many entries as it needs.
 *
 * @param entries - The device's own store, one named entry at a time.
 * @returns A store `supabase.auth` can be handed.
 */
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
