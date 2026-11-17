import 'react-native-url-polyfill/auto';

import type { Database } from '@trellis/db/database';
import { createClient } from '@supabase/supabase-js';

import { env } from '../device/env';
import { sessionStore } from './session-store';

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
