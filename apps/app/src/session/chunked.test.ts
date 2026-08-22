import { describe, expect, it } from 'vitest';

import { chunkedStorage } from './chunked';
import type { EntryStore, SessionStore } from './contract';

/**
 * A keystore in a Map, with the whole of its contents visible.
 *
 * Visible on purpose. Half of what this adapter promises is about what is left
 * on the device rather than what a read returns, and a store that only answers
 * `read` could not tell a swept key from a key full of orphans.
 */
interface FakeKeystore extends EntryStore {
  /** Every entry, so a test can assert on what a write or a removal left. */
  readonly entries: Map<string, string>;
  /** Fails the next write, however many writes have already gone through. */
  failAfter(writes: number): void;
}

/** How many writes are allowed before `failAfter` stops allowing them. */
const NO_LIMIT = Number.POSITIVE_INFINITY;

/** What the fake throws when a test has told it to stop writing. */
const INTERRUPTED = 'the phone stopped answering';

/**
 * @returns A keystore that holds everything it is given, in memory.
 */
function fakeKeystore(): FakeKeystore {
  const entries = new Map<string, string>();
  let writesLeft = NO_LIMIT;

  return {
    entries,
    failAfter: (writes: number) => {
      writesLeft = writes;
    },
    read: (name) => Promise.resolve(entries.get(name) ?? null),
    write: (name, value) => {
      if (writesLeft <= 0) return Promise.reject(new Error(INTERRUPTED));
      writesLeft -= 1;
      entries.set(name, value);
      return Promise.resolve();
    },
    erase: (name) => {
      entries.delete(name);
      return Promise.resolve();
    },
  };
}

/** The key the app's Supabase client really uses, in the shape it really has. */
const KEY = 'sb-eqexample-auth-token';

/**
 * The chunk size the adapter uses, restated so a test can name a value that
 * needs a known number of chunks. Derived in `chunked.ts` from the keychain's
 * own limit; if that derivation changes, these expectations are what notices.
 */
const CHUNK_CHARACTERS = 512;

/**
 * The keychain entry limit the chunk size is derived against, in bytes.
 * Restated from `chunked.ts` so the test asserts against the platform's figure
 * rather than against whatever arithmetic the adapter happens to do.
 */
const KEYCHAIN_VALUE_LIMIT_BYTES = 2_048;

/** One escape in a `encodeURIComponent` result, which is one UTF-8 byte. */
const UTF8_ESCAPE = /%[0-9A-F]{2}/gu;

/**
 * @param value - Any string.
 * @returns How many bytes it takes in UTF-8.
 *
 * `TextEncoder` and `Buffer` are host globals the app's ESLint configuration
 * refuses under `src/`, and `encodeURIComponent` is an ECMAScript built-in that
 * answers the same question exactly: it writes one escape per UTF-8 byte for
 * every character outside the unreserved set, and one character for the rest.
 */
function utf8Bytes(value: string): number {
  return encodeURIComponent(value).replace(UTF8_ESCAPE, 'x').length;
}

/**
 * @param characters - How long the value should be.
 * @param fill - The character to repeat.
 * @returns A value of exactly that length.
 */
function valueOf(characters: number, fill = 'a'): string {
  return fill.repeat(characters);
}

/**
 * @param keystore - The keystore behind the store under test.
 * @returns Every entry name in it, sorted.
 */
function entryNames(keystore: FakeKeystore): string[] {
  return [...keystore.entries.keys()].sort();
}

describe('chunkedStorage', () => {
  it('round-trips a value small enough for one entry', async () => {
    const keystore = fakeKeystore();
    const store: SessionStore = chunkedStorage(keystore);

    await store.setItem(KEY, 'a short session');

    expect(await store.getItem(KEY)).toBe('a short session');
    expect(entryNames(keystore)).toStrictEqual([`${KEY}.0`, `${KEY}.manifest`]);
  });

  it('round-trips a value that needs several entries', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    // Two and a bit chunks, so the last one is short and the join has to be in
    // order rather than merely complete.
    const value = `${valueOf(CHUNK_CHARACTERS, 'x')}${valueOf(CHUNK_CHARACTERS, 'y')}${valueOf(10, 'z')}`;

    await store.setItem(KEY, value);

    expect(await store.getItem(KEY)).toBe(value);
    expect(keystore.entries.get(`${KEY}.0`)).toBe(valueOf(CHUNK_CHARACTERS, 'x'));
    expect(keystore.entries.get(`${KEY}.2`)).toBe(valueOf(10, 'z'));
    expect(entryNames(keystore)).toStrictEqual([
      `${KEY}.0`,
      `${KEY}.1`,
      `${KEY}.2`,
      `${KEY}.manifest`,
    ]);
  });

  it('keeps every chunk under the keychain entry limit', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    // Every character three UTF-8 bytes, which is the worst case the chunk size
    // is derived against.
    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 3, '一'));

    for (const [name, entry] of keystore.entries) {
      expect(utf8Bytes(entry), name).toBeLessThanOrEqual(KEYCHAIN_VALUE_LIMIT_BYTES);
    }
  });

  it('never splits a surrogate pair across two entries', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    // The pair straddles the chunk boundary: one code unit of it would fall in
    // the first chunk and one in the second if the split ignored pairs.
    const value = `${valueOf(CHUNK_CHARACTERS - 1)}\u{1f331}${valueOf(CHUNK_CHARACTERS)}`;

    await store.setItem(KEY, value);

    expect(keystore.entries.get(`${KEY}.0`)).toBe(valueOf(CHUNK_CHARACTERS - 1));
    expect(keystore.entries.get(`${KEY}.1`)?.startsWith('\u{1f331}')).toBe(true);
    expect(await store.getItem(KEY)).toBe(value);
  });

  it('deletes the chunks a longer session left behind', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 3, 'l'));

    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS, 's'));

    expect(await store.getItem(KEY)).toBe(valueOf(CHUNK_CHARACTERS, 's'));
    expect(entryNames(keystore)).toStrictEqual([`${KEY}.0`, `${KEY}.manifest`]);
  });

  it('reports no session when a chunk in the middle is gone', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 3, 'm'));

    keystore.entries.delete(`${KEY}.1`);

    expect(await store.getItem(KEY)).toBeNull();
  });

  it('reports no session when a chunk comes back the wrong length', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 2, 't'));

    keystore.entries.set(`${KEY}.1`, 'truncated');

    expect(await store.getItem(KEY)).toBeNull();
  });

  it('reports no session when the manifest is not readable', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 2, 'v'));

    keystore.entries.set(`${KEY}.manifest`, 'not json at all');
    expect(await store.getItem(KEY)).toBeNull();

    keystore.entries.set(`${KEY}.manifest`, JSON.stringify({ version: 2, chunks: 2 }));
    expect(await store.getItem(KEY)).toBeNull();
  });

  it('leaves nothing on the device when the session is removed', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 4, 'r'));

    await store.removeItem(KEY);

    expect(keystore.entries.size).toBe(0);
    expect(await store.getItem(KEY)).toBeNull();
  });

  it('leaves nothing behind even when a previous write was interrupted', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 3, 'o'));
    // Two chunks written, then the phone stops answering: the third chunk, the
    // sweep of the fourth and the new manifest all fail to happen.
    keystore.failAfter(2);
    await expect(store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 3, 'p'))).rejects.toThrow(
      INTERRUPTED,
    );

    keystore.failAfter(NO_LIMIT);
    await store.removeItem(KEY);

    expect(keystore.entries.size).toBe(0);
  });

  it('reads no session at all after a write is interrupted', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);
    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 2, 'b'));

    keystore.failAfter(1);
    await expect(store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 2, 'c'))).rejects.toThrow(
      INTERRUPTED,
    );

    // Half of the old session and half of the new one is on the device, and the
    // adapter refuses all of it rather than handing back either.
    expect(await store.getItem(KEY)).toBeNull();
  });

  it('keeps working after a write has failed', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);

    keystore.failAfter(0);
    await expect(store.setItem(KEY, 'refused')).rejects.toThrow(INTERRUPTED);

    keystore.failAfter(NO_LIMIT);
    await store.setItem(KEY, 'accepted');
    expect(await store.getItem(KEY)).toBe('accepted');
  });

  it('refuses a value too large to sweep', async () => {
    const store = chunkedStorage(fakeKeystore());
    // One chunk past the ceiling of 64.
    await expect(store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 65, 'h'))).rejects.toThrow(
      /stores at most 64/u,
    );
  });

  it('round-trips an empty value', async () => {
    const keystore = fakeKeystore();
    const store = chunkedStorage(keystore);

    await store.setItem(KEY, '');

    expect(await store.getItem(KEY)).toBe('');
    expect(entryNames(keystore)).toStrictEqual([`${KEY}.manifest`]);
  });

  it('reports no session for a key nothing was ever written to', async () => {
    expect(await chunkedStorage(fakeKeystore()).getItem(KEY)).toBeNull();
  });

  it('keeps two keys apart', async () => {
    const store = chunkedStorage(fakeKeystore());
    const other = `${KEY}-code-verifier`;

    await store.setItem(KEY, valueOf(CHUNK_CHARACTERS * 2, '1'));
    await store.setItem(other, valueOf(CHUNK_CHARACTERS * 2, '2'));
    await store.removeItem(other);

    expect(await store.getItem(KEY)).toBe(valueOf(CHUNK_CHARACTERS * 2, '1'));
    expect(await store.getItem(other)).toBeNull();
  });

  it('does not interleave two writes started at once', async () => {
    const store = chunkedStorage(fakeKeystore());
    const first = valueOf(CHUNK_CHARACTERS * 3, 'f');
    const second = valueOf(CHUNK_CHARACTERS, 's');

    await Promise.all([store.setItem(KEY, first), store.setItem(KEY, second)]);

    // Whichever went second, what is on the device is one of them whole.
    expect([first, second]).toContain(await store.getItem(KEY));
  });
});
