import Constants from 'expo-constants';

import { PUBLIC_ENV_EXTRA_KEY, readPublicEnv } from './env-contract';
import type { PublicEnv } from './env-contract';

export const env: PublicEnv = readPublicEnv(
  Constants.expoConfig?.extra?.[PUBLIC_ENV_EXTRA_KEY],
  'the Expo manifest',
);
