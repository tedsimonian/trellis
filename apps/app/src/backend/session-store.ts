import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { chunkedStorage } from './chunked';
import type { EntryStore, SessionStore } from './contract';
import { migratedStorage } from './migrated';

const KEYCHAIN_READABLE_WHILE_LOCKED: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

const keystoreEntries: EntryStore = {
  read: async (name) => await SecureStore.getItemAsync(name, KEYCHAIN_READABLE_WHILE_LOCKED),
  write: async (name, value) => {
    await SecureStore.setItemAsync(name, value, KEYCHAIN_READABLE_WHILE_LOCKED);
  },
  erase: async (name) => {
    await SecureStore.deleteItemAsync(name, KEYCHAIN_READABLE_WHILE_LOCKED);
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
