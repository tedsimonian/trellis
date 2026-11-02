import 'react-native-url-polyfill/auto';

import type { Database } from '@trellis/db/database';
import { createClient } from '@supabase/supabase-js';

import { env } from '../device/env';
import { sessionStore } from './session-store';

// `detectSessionInUrl` is off because native Google sign-in never redirects through a URL: the ID token arrives in process from Play Services.
// No `lock`: the auth client serialises refreshes itself and the `processLock` option older React Native examples pass is deprecated.
// The type is inferred rather than annotated: `createClient` carries five generic parameters describing the database schema, and a bare `SupabaseClient` annotation silently widens them.
// Supabase's publishable key reads under row level security, which rather than key secrecy is what keeps one gardener out of another's garden. https://supabase.com/docs/guides/api/api-keys
export const supabase = createClient<Database>(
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
