import AsyncStorage from '@react-native-async-storage/async-storage';

import { forgetGardenerState } from './device-keys';

/**
 * The one place the gardener's own keys are removed from device storage.
 *
 * `device-keys.ts` is the rule and holds no storage, so that the sign-out rule
 * and every test can read it without a device behind them. This is the wiring
 * that rule needs, and it is `AsyncStorage` because that is what every one of
 * those keys was written with.
 *
 * The session is not removed here. Its key is named by `supabase.auth` rather
 * than by this app, and `supabase.auth.signOut()` is what removes it; see
 * `session/store.ts`.
 */

/**
 * Clears everything this phone holds for the gardener who is leaving.
 *
 * Never rejects. A store that refuses one key is swallowed by the rule, which
 * says why.
 */
export async function forgetGardener(): Promise<void> {
  await forgetGardenerState(async (key) => {
    await AsyncStorage.removeItem(key);
  });
}
