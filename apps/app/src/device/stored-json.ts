import AsyncStorage from '@react-native-async-storage/async-storage';

export async function readStoredJson<Value>(
  key: string,
  parse: (stored: unknown) => Value,
  fallback: Value,
): Promise<Value> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw === null ? fallback : parse(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

export async function writeStoredJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

export async function removeStored(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    return;
  }
}
