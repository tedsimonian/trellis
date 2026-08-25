import Constants from 'expo-constants';

import { PUBLIC_ENV_EXTRA_KEY, readPartialPublicEnv } from '../env-contract';
import type { AnalyticsConfiguration } from './analytics';

/**
 * Where the measurements go, read off the build's own manifest.
 *
 * Its own file for the reason `probe-host.ts` is one: the visual harness needs a
 * different answer, and this is the only thing that differs between the two.
 * `configuration.harness.ts` is that answer, and it is null, which is what makes
 * "the harness sends nothing" a property of the bundle rather than a rule.
 *
 * **It reads the manifest rather than `env.ts`, and never throws.** `env.ts`
 * validates the whole contract at import and fails loudly where a required value
 * is missing, which is exactly right for the Supabase address the app cannot
 * work without. It is exactly wrong here: measuring the product may never be the
 * reason the product does not start, so a manifest that could not be read is a
 * build that measures nothing rather than a build that refuses to open.
 *
 * The values still go through the one contract in `env-contract.ts`, in its
 * partial form: the two read here are optional, and whether the required values
 * beside them are present is `env.ts`'s question rather than this file's.
 */

/**
 * Whatever trailing slashes an address was recorded with.
 *
 * The contract accepts a URL, and a URL is as valid with a trailing slash as
 * without, so both are things somebody can honestly type. Every path this app
 * asks for opens with one, so a host keeping its own would ask for `//batch/`.
 */
const TRAILING_SLASHES = /\/+$/u;

/**
 * Where to send, or null where this build does not measure itself.
 *
 * Both halves have to be recorded. A key with no address names no service and an
 * address with no key names no project, so either one alone is nobody having
 * finished the choice rather than half of it made.
 *
 * @returns The configuration, or null.
 */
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
    // A manifest that is not there, or one carrying a key of the wrong shape.
    // Either way this build measures nothing, which is the state every build
    // there has ever been is in.
    return null;
  }
}
