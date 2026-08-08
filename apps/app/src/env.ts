import Constants from 'expo-constants';

import { PUBLIC_ENV_EXTRA_KEY, readPublicEnv } from './env-contract';
import type { PublicEnv } from './env-contract';

/**
 * The public environment this build was made with.
 *
 * `app.config.ts` validated these values against the same schema and published
 * them into the Expo manifest; this reads them back and validates again, so a
 * manifest that arrived without them fails at start-up with a message naming
 * the missing value rather than at the first request that needed it.
 */
export const env: PublicEnv = readPublicEnv(
  Constants.expoConfig?.extra?.[PUBLIC_ENV_EXTRA_KEY],
  'the Expo manifest',
);
