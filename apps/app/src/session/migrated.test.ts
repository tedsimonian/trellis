import { describe, expect, it } from 'vitest';

import type { SessionStore } from './contract';
import { migratedStorage } from './migrated';

/** A session store in a Map, with what it holds visible to the test. */
interface FakeStore extends SessionStore {
  /** Everything in it, so a test can see what a migration left behind. */
  readonly values: Map<string, string>;
  /** Makes every call throw, which is what a store the app is leaving may do. */
  breakIt(): void;
}

/** What a broken store throws. */
const UNAVAILABLE = 'this store is not answering';

/**
 * @param initial - What is in it before the test starts.
 * @returns A store that holds whatever it is given, in memory.
 */
function fakeStore(initial: Readonly<Record<string, string>> = {}): FakeStore {
  const values = new Map(Object.entries(initial));
  let broken = false;

  /** @throws {Error} When the test has broken this store. */
  function refuseIfBroken(): void {
    if (broken) throw new Error(UNAVAILABLE);
  }

  return {
    values,
    breakIt: () => {
      broken = true;
    },
    getItem: (key) => {
      refuseIfBroken();
      return Promise.resolve(values.get(key) ?? null);
    },
    setItem: (key, value) => {
      refuseIfBroken();
      values.set(key, value);
      return Promise.resolve();
    },
    removeItem: (key) => {
      refuseIfBroken();
      values.delete(key);
      return Promise.resolve();
    },
  };
}

/** The key the app's Supabase client really uses, in the shape it really has. */
const KEY = 'sb-eqexample-auth-token';

/** A stand-in for the session bytes. Its content is nothing to do with this file. */
const OLD_SESSION = '{"access_token":"the session already on the phone"}';

describe('migratedStorage', () => {
  it('carries the old store across on the first read, then clears it', async () => {
    const from = fakeStore({ [KEY]: OLD_SESSION });
    const to = fakeStore();
    const store = migratedStorage({ from, to });

    expect(await store.getItem(KEY)).toBe(OLD_SESSION);

    expect(to.values.get(KEY)).toBe(OLD_SESSION);
    expect(from.values.has(KEY)).toBe(false);
  });

  it('leaves the old store alone once it is empty', async () => {
    const from = fakeStore();
    const to = fakeStore({ [KEY]: 'the session written since' });
    const store = migratedStorage({ from, to });

    expect(await store.getItem(KEY)).toBe('the session written since');
  });

  it('keeps the new store when both hold something, and still clears the old', async () => {
    const from = fakeStore({ [KEY]: OLD_SESSION });
    const to = fakeStore({ [KEY]: 'the newer session' });
    const store = migratedStorage({ from, to });

    expect(await store.getItem(KEY)).toBe('the newer session');
    expect(from.values.has(KEY)).toBe(false);
  });

  it('looks in the old store once, not on every read', async () => {
    const from = fakeStore({ [KEY]: OLD_SESSION });
    const to = fakeStore();
    const store = migratedStorage({ from, to });

    await store.getItem(KEY);
    // Something puts a value back in the store the app has left. Nothing should
    // pick it up, because the question was settled at start-up.
    from.values.set(KEY, 'a straggler');
    await store.setItem(KEY, 'what the app wrote');

    expect(await store.getItem(KEY)).toBe('what the app wrote');
  });

  it('carries the old store across before a write can overwrite it', async () => {
    const from = fakeStore({ [KEY]: OLD_SESSION });
    const to = fakeStore();
    const store = migratedStorage({ from, to });

    await store.setItem(KEY, 'what the app wrote');

    expect(await store.getItem(KEY)).toBe('what the app wrote');
    expect(from.values.has(KEY)).toBe(false);
  });

  it('leaves nothing in either store when the session is removed', async () => {
    const from = fakeStore({ [KEY]: OLD_SESSION });
    const to = fakeStore();
    const store = migratedStorage({ from, to });

    await store.removeItem(KEY);

    expect(from.values.size).toBe(0);
    expect(to.values.size).toBe(0);
    expect(await store.getItem(KEY)).toBeNull();
  });

  it('keeps the old copy when the new store cannot take it', async () => {
    const from = fakeStore({ [KEY]: OLD_SESSION });
    const to = fakeStore();
    to.breakIt();
    const store = migratedStorage({ from, to });

    await expect(store.getItem(KEY)).rejects.toThrow(UNAVAILABLE);

    // Nothing was deleted, so the next run of the app tries the move again.
    expect(from.values.get(KEY)).toBe(OLD_SESSION);
  });

  it('signs nobody out when the old store is the one that fails', async () => {
    const from = fakeStore({ [KEY]: OLD_SESSION });
    from.breakIt();
    const to = fakeStore({ [KEY]: 'the session in the keystore' });
    const store = migratedStorage({ from, to });

    expect(await store.getItem(KEY)).toBe('the session in the keystore');
  });

  it('migrates each key on its own', async () => {
    const verifier = `${KEY}-code-verifier`;
    const from = fakeStore({ [KEY]: OLD_SESSION, [verifier]: 'a verifier' });
    const to = fakeStore();
    const store = migratedStorage({ from, to });

    expect(await store.getItem(KEY)).toBe(OLD_SESSION);
    expect(from.values.get(verifier)).toBe('a verifier');

    expect(await store.getItem(verifier)).toBe('a verifier');
    expect(from.values.size).toBe(0);
  });

  it('moves the value once when two reads start together', async () => {
    const from = fakeStore({ [KEY]: OLD_SESSION });
    const to = fakeStore();
    const store = migratedStorage({ from, to });

    const [first, second] = await Promise.all([store.getItem(KEY), store.getItem(KEY)]);

    expect(first).toBe(OLD_SESSION);
    expect(second).toBe(OLD_SESSION);
  });
});
