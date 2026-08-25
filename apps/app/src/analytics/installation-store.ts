import AsyncStorage from '@react-native-async-storage/async-storage';

import { now } from '../clock';
import { ANALYTICS_INSTALLATION_KEY } from '../device-keys';
import { installationIdFrom, mintInstallationId } from './installation';

/**
 * Where the name this installation is measured under is kept, which is the only
 * thing in this file.
 *
 * The rules are in `installation.ts` and the device is here, which is the split
 * `garden/measured-cell-store.ts` keeps for the measured cells.
 *
 * **A refused read or write costs a measurement and never anything else.** The
 * store answers null, `analytics.ts` drops what it was holding and writes one
 * line to the log, and no screen anywhere is different. That is the whole of the
 * failure handling, because there is nothing here worth a retry.
 */

/**
 * The name this installation is measured under, minting one if it has none.
 *
 * Read and written in one act rather than through held state, for the reason the
 * measured cells are: only one caller is ever in flight, because `analytics.ts`
 * asks once and hands the same promise to everybody who wants the answer.
 *
 * @returns The name, or null where the device could not answer.
 */
export async function installationName(): Promise<string | null> {
  try {
    const stored = installationIdFrom(await AsyncStorage.getItem(ANALYTICS_INSTALLATION_KEY));
    if (stored !== null) return stored;
    const minted = mintInstallationId(Math.random, now());
    await AsyncStorage.setItem(ANALYTICS_INSTALLATION_KEY, minted);
    return minted;
  } catch {
    // The device refused. Nothing is measured on this launch and nothing else
    // changes; the next launch asks again.
    return null;
  }
}
