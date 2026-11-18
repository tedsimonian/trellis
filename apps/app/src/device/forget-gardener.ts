import AsyncStorage from '@react-native-async-storage/async-storage';

import { forgetGardenerState } from './device-keys';

export async function forgetGardener(): Promise<void> {
  await forgetGardenerState(async (key) => {
    await AsyncStorage.removeItem(key);
  });
}
