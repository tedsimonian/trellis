import AsyncStorage from '@react-native-async-storage/async-storage';

import { SETUP_CARD_KEY } from '../device/device-keys';
import { setupCardFrom, type SetupCardRecord } from './setup-card';

export async function readSetupCard(): Promise<SetupCardRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(SETUP_CARD_KEY);
    return raw === null ? null : setupCardFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function writeSetupCard(record: SetupCardRecord): Promise<void> {
  try {
    await AsyncStorage.setItem(SETUP_CARD_KEY, JSON.stringify(record));
  } catch {
    // Ignored.
  }
}
