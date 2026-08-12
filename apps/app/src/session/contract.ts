/**
 * The two shapes the session store is built from.
 *
 * They are separate because the chunking rule and the place the bytes land are
 * separate problems. `SessionStore` is what `supabase.auth` asks for: a value
 * under a key, however that is arranged underneath. `EntryStore` is what a
 * phone offers: one named entry at a time, with a size limit on each. The
 * adapter in `chunked.ts` is the only thing that knows how to get the first out
 * of the second, and it is a pure module because neither of these types names a
 * platform.
 */

/**
 * Where a Supabase session is kept.
 *
 * Structurally what `supabase-js` accepts for its `auth.storage` option, which
 * it declares as `SupportedStorage`. Restated here rather than imported,
 * because that type lives in `@supabase/auth-js` and this app depends on
 * `@supabase/supabase-js`; importing it would reach past a package's own
 * declared surface into one of its dependencies.
 */
export interface SessionStore {
  /**
   * @param key - The key the session is filed under.
   * @returns The stored value, or null where there is none to be had.
   */
  getItem(key: string): Promise<string | null>;

  /**
   * @param key - The key to file the session under.
   * @param value - The whole value, replacing whatever was there.
   */
  setItem(key: string, value: string): Promise<void>;

  /**
   * @param key - The key to empty.
   */
  removeItem(key: string): Promise<void>;
}

/**
 * One named entry in a device store, which is the smallest thing a phone offers.
 *
 * Deliberately narrower than `SessionStore`: an entry holds whatever it is
 * given and has no idea that several of them together make one session. That is
 * what lets the chunking rule be tested against a plain object in memory rather
 * than against a keystore.
 */
export interface EntryStore {
  /**
   * @param name - The entry's own name, which is not the session key.
   * @returns What is in it, or null where nothing is.
   */
  read(name: string): Promise<string | null>;

  /**
   * @param name - The entry's own name.
   * @param value - What to put in it.
   */
  write(name: string, value: string): Promise<void>;

  /**
   * @param name - The entry to delete. Deleting one that is not there is not a failure.
   */
  erase(name: string): Promise<void>;
}
