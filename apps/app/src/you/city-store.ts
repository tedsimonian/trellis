import AsyncStorage from '@react-native-async-storage/async-storage';

import { ACCOUNT_CITY_KEY } from '../device/device-keys';

import { accountCityFrom, type AccountCity } from './city';

export async function readAccountCity(): Promise<AccountCity | null> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNT_CITY_KEY);
    return raw === null ? null : accountCityFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function writeAccountCity(city: AccountCity): Promise<boolean> {
  try {
    await AsyncStorage.setItem(ACCOUNT_CITY_KEY, JSON.stringify(city));
    return true;
  } catch {
    return false;
  }
}
