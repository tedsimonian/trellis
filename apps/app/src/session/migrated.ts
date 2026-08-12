import type { SessionStore } from './contract';

/**
 * A session store that carries a value across from the store the app used to
 * keep it in.
 *
 * Somebody is signed in on a phone right now with their session in ordinary app
 * storage, and moving that store into the keystore must not be what signs them
 * out. So the first time a key is asked for, the old store is looked in, and
 * anything found there is written to the new one and then cleared.
 *
 * **The old copy is only ever cleared after the new one exists.** Every step
 * that could fail happens before the deletion, so an interrupted move leaves the
 * old store exactly as it was and the next run tries again. Losing the plain
 * copy before the secure one lands is the one outcome this must not have,
 * because it is the outcome the migration is here to prevent.
 *
 * **A failure in the old store is not a failure.** It is a store the app is
 * leaving, so a phone that cannot answer for it still signs in normally against
 * the new one.
 *
 * The move survives its own success. It runs once per key per app run, and after
 * that every call goes straight through, so nothing is paying for a migration
 * that finished months ago beyond a single read at start-up.
 */

/**
 * @param options - The two stores.
 * @param options.from - Where the session used to be kept.
 * @param options.to - Where it is kept now, and where every call is answered from.
 * @returns A store that answers from `to`, having first emptied `from`.
 */
export function migratedStorage(options: {
  readonly from: SessionStore;
  readonly to: SessionStore;
}): SessionStore {
  const { from, to } = options;

  /** The move for each key, kept so it runs once and is waited on by the rest. */
  const moves = new Map<string, Promise<void>>();

  /**
   * Takes one key across, if there is anything to take.
   *
   * @param key - The session key.
   */
  async function move(key: string): Promise<void> {
    try {
      const carried = await from.getItem(key);
      if (carried === null) return;

      // The new store wins where both hold something. It is the one the app has
      // been writing to, so the old value is a leftover rather than a newer
      // answer, and the point of reading it here is to be sure it is gone.
      if ((await to.getItem(key)) === null) {
        await to.setItem(key, carried);
      }
      await from.removeItem(key);
    } catch {
      // Deliberately silent, and the ordering above is why it can be. Nothing
      // has been deleted at the point any of these can throw, so the old copy is
      // still there for the next run to find.
      return;
    }
  }

  /**
   * @param key - The session key.
   * @returns Once the old store has been dealt with for that key.
   */
  async function moved(key: string): Promise<void> {
    const already = moves.get(key);
    if (already !== undefined) {
      await already;
      return;
    }

    const running = move(key);
    moves.set(key, running);
    await running;
  }

  return {
    getItem: async (key) => {
      await moved(key);
      return await to.getItem(key);
    },
    setItem: async (key, value) => {
      await moved(key);
      await to.setItem(key, value);
    },
    removeItem: async (key) => {
      await moved(key);
      await to.removeItem(key);
      // Signing out has to leave nothing behind anywhere, and the move only
      // clears the old store when it found something to carry. This is what
      // covers a key it found empty and one written since.
      await from.removeItem(key).catch(() => undefined);
    },
  };
}
