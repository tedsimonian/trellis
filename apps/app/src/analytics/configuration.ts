import Constants from 'expo-constants';

import { PUBLIC_ENV_EXTRA_KEY, readPartialPublicEnv } from '../device/env-contract';
import type { AnalyticsConfiguration } from './analytics';

const TRAILING_SLASHES = /\/+$/u;

export function analyticsConfiguration(): AnalyticsConfiguration | null {
  try {
    const env = readPartialPublicEnv(
      Constants.expoConfig?.extra?.[PUBLIC_ENV_EXTRA_KEY],
      'the Expo manifest',
    );
    const key = env.EXPO_PUBLIC_POSTHOG_KEY;
    const host = env.EXPO_PUBLIC_POSTHOG_HOST;
    if (key === undefined || host === undefined) return null;
    return { key, host: host.replace(TRAILING_SLASHES, '') };
  } catch {
    return null;
  }
}
