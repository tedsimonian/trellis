import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';

import { env } from './env';
import { sessionStore } from './session/store';

/**
 * The Supabase client, holding the signed-in session for the whole app.
 *
 * Three of these options are what makes the browser-shaped default work on a
 * phone, and each one is load bearing:
 *
 * - `storage` puts the session in the phone's keystore, because there is no
 *   browser local storage to fall back on and because a refresh token is a
 *   long-lived bearer credential. See `session/store.ts`.
 * - `detectSessionInUrl` is off, because native Google sign-in never redirects
 *   through a URL. The ID token arrives in process from Play Services.
 * - `autoRefreshToken` is paired with the app-state listener in `use-session`,
 *   which stops the refresh timer while the app is backgrounded.
 *
 * No `lock`. Older React Native examples pass `processLock`; the auth client
 * now serialises refreshes itself and the option is deprecated.
 *
 * The type is inferred rather than annotated, because `createClient` carries
 * five generic parameters that describe the database schema and a bare
 * `SupabaseClient` annotation silently widens them to the wrong shape. Slice 5
 * replaces the inference with the generated database types.
 *
 * Only the publishable key is here. Row level security, not key secrecy, is
 * what keeps one gardener out of another's garden.
 */
export const supabase = createClient(
  env.EXPO_PUBLIC_SUPABASE_URL,
  env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      storage: sessionStore,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);
