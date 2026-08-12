import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { chunkedStorage } from './chunked';
import type { EntryStore, SessionStore } from './contract';
import { migratedStorage } from './migrated';

/**
 * Where the signed-in Supabase session is kept, and the only file here that
 * names a platform.
 *
 * The rules are in `chunked.ts` and `migrated.ts`, both of which are pure and
 * tested. This is the wiring: which store the chunks land in, and what the app
 * is migrating away from.
 *
 * **On a phone the chunks go in the keystore.** `expo-secure-store` is the
 * Android Keystore and the iOS keychain, so the refresh token, which is a
 * long-lived bearer credential, is encrypted by hardware the app cannot read
 * out. That is the change: it used to sit in the clear in `AsyncStorage`, which
 * is readable from a rooted phone and, depending on the manifest's backup flags,
 * through an ADB backup. Finding 17 of the code practices audit of 2026-08-10.
 *
 * **On the web the chunks go in `localStorage`, and that is not secure.** A
 * browser has no keystore, and this file will not pretend otherwise by dressing
 * the same plain storage up in the secure adapter's name. What it does instead
 * is put the identical code path over the plain store, so the visual harness
 * exercises the real chunking and the real migration on every capture rather
 * than photographing a path the phone never takes. Nothing ships for the web:
 * `app.config.ts` says why the platform is declared at all, which is
 * `tools/visual-harness` and nothing else.
 *
 * **The web has no third option worth taking.** Encrypting for a browser needs a
 * key, and the only place to put the key is the same `localStorage`, which
 * secures nothing and reads as though it does.
 *
 * `@supabase/supabase-js` recommends a different answer for this problem in its
 * own JSDoc: an AES key in the keystore and the ciphertext in `AsyncStorage`.
 * The captain settled on chunking instead, and it is the stronger of the two on
 * a phone. Under the recommendation the session still leaves the keystore and
 * lives in plain app storage, merely encrypted, and the app takes on two more
 * libraries and a hand-rolled crypto seam to get there. Under this one the bytes
 * never leave the keystore.
 */

/**
 * When iOS will hand a keychain entry back.
 *
 * `AFTER_FIRST_UNLOCK` rather than the module's `WHEN_UNLOCKED` default. The
 * auth client can wake to refresh a token while the phone is locked in a
 * pocket, and under the default that read fails and the gardener finds
 * themselves signed out. iOS only; Android ignores it, and the app is Android
 * first, so it is set here to be right rather than because anything runs on it
 * today.
 *
 * No `requireAuthentication`. Opening the app must not ask for a fingerprint,
 * and an entry stored under that option is invalidated by the phone whenever
 * the enrolled biometrics change, which would sign a gardener out for buying a
 * new thumb.
 */
const KEYCHAIN_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

/** The phone's own keystore, one entry at a time. */
const keystoreEntries: EntryStore = {
  read: async (name) => await SecureStore.getItemAsync(name, KEYCHAIN_OPTIONS),
  write: async (name, value) => {
    await SecureStore.setItemAsync(name, value, KEYCHAIN_OPTIONS);
  },
  erase: async (name) => {
    await SecureStore.deleteItemAsync(name, KEYCHAIN_OPTIONS);
  },
};

/** Ordinary app storage, one entry at a time. `localStorage` on the web. */
const plainEntries: EntryStore = {
  read: async (name) => await AsyncStorage.getItem(name),
  write: async (name, value) => {
    await AsyncStorage.setItem(name, value);
  },
  erase: async (name) => {
    await AsyncStorage.removeItem(name);
  },
};

/**
 * The store `supabase.auth` is handed.
 *
 * `AsyncStorage` appears on both sides on the web, and the two uses do not
 * collide: the migration reads the bare key, and the chunked adapter writes only
 * suffixed ones. See `MANIFEST_SUFFIX` in `chunked.ts`.
 */
export const sessionStore: SessionStore = migratedStorage({
  from: AsyncStorage,
  to: chunkedStorage(Platform.OS === 'web' ? plainEntries : keystoreEntries),
});
