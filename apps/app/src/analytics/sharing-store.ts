import AsyncStorage from '@react-native-async-storage/async-storage';

import { ANALYTICS_SHARING_KEY } from '../device/device-keys';

const STOPPED = 'off';

export async function readSharing(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ANALYTICS_SHARING_KEY)) !== STOPPED;
  } catch {
    return true;
  }
}

export async function writeSharing(on: boolean): Promise<boolean> {
  try {
    if (on) await AsyncStorage.removeItem(ANALYTICS_SHARING_KEY);
    else await AsyncStorage.setItem(ANALYTICS_SHARING_KEY, STOPPED);
    return true;
  } catch {
    return false;
  }
}
