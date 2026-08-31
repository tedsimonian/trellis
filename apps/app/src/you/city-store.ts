import AsyncStorage from '@react-native-async-storage/async-storage';

import { ACCOUNT_CITY_KEY } from '../device-keys';

import { accountCityFrom, type AccountCity } from './city';

/**
 * Where the city a new bed is planned against is kept, which is all this file is.
 *
 * The rules are in `city.ts` and the device is here, which is the split
 * `garden/measured-cell-store.ts` keeps for the measured cells.
 *
 * **A refused read costs the change and never the garden.** The city then reads
 * as the one the garden is in, which is where it stands before a gardener has
 * ever changed it, and every bed already written keeps its own city whatever
 * this file answers.
 */

/**
 * What the gardener has changed the city to, or null.
 *
 * @returns The city, or null where they have never changed it or the device
 *          cannot answer.
 */
export async function readAccountCity(): Promise<AccountCity | null> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNT_CITY_KEY);
    return raw === null ? null : accountCityFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Writes down the city a new bed is planned against from now on.
 *
 * @param city - The place, its guarded cell and what the guard said.
 * @returns True where it was stored, and false where the device refused, which
 *          is what the screen has to say rather than swallow.
 */
export async function writeAccountCity(city: AccountCity): Promise<boolean> {
  try {
    await AsyncStorage.setItem(ACCOUNT_CITY_KEY, JSON.stringify(city));
    return true;
  } catch {
    return false;
  }
}
