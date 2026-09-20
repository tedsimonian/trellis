import AsyncStorage from '@react-native-async-storage/async-storage';

import { now } from '../device/clock';
import { ANALYTICS_INSTALLATION_KEY } from '../device/device-keys';
import { installationIdFrom, mintInstallationId } from './installation';

export async function installationName(): Promise<string | null> {
  try {
    const stored = installationIdFrom(await AsyncStorage.getItem(ANALYTICS_INSTALLATION_KEY));
    if (stored !== null) return stored;
    const minted = mintInstallationId(Math.random, now());
    await AsyncStorage.setItem(ANALYTICS_INSTALLATION_KEY, minted);
    return minted;
  } catch {
    return null;
  }
}
