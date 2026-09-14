import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { chunkedStorage } from './chunked';
import type { EntryStore, SessionStore } from './contract';
import { migratedStorage } from './migrated';

// iOS hands a keychain entry back under the module's `WHEN_UNLOCKED` default only while the phone is
// unlocked, and the auth client wakes to refresh a token in a locked pocket: https://docs.expo.dev/versions/latest/sdk/securestore/
// No `requireAuthentication`: iOS and Android both invalidate an entry stored under it whenever the
// enrolled biometrics change.
const KEYCHAIN_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

const keystoreEntries: EntryStore = {
  read: async (name) => await SecureStore.getItemAsync(name, KEYCHAIN_OPTIONS),
  write: async (name, value) => {
    await SecureStore.setItemAsync(name, value, KEYCHAIN_OPTIONS);
  },
  erase: async (name) => {
    await SecureStore.deleteItemAsync(name, KEYCHAIN_OPTIONS);
  },
};

const plainEntries: EntryStore = {
  read: async (name) => await AsyncStorage.getItem(name),
  write: async (name, value) => {
    await AsyncStorage.setItem(name, value);
  },
  erase: async (name) => {
    await AsyncStorage.removeItem(name);
  },
};

export const sessionStore: SessionStore = migratedStorage({
  from: AsyncStorage,
  to: chunkedStorage(Platform.OS === 'web' ? plainEntries : keystoreEntries),
});
