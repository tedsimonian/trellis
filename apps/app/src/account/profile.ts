import type { Session } from '@supabase/supabase-js';
import { type AuthProvider, authProviderSchema } from '@trellis/domain';

import { logFailure } from '../crash/log';

export type ProfileOutcome =
  { readonly kind: 'ready' } | { readonly kind: 'failed'; readonly message: string };

export interface EnsureProfileArgs {
  readonly p_timezone: string;
  readonly p_locale: string;
  readonly p_provider: AuthProvider;
}

export type EnsureProfileCall = (
  args: EnsureProfileArgs,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

const SOMETHING_WENT_WRONG = 'Something went wrong. Try again.';

const CHECK_YOUR_CONNECTION = 'Check your connection and try again.';

// Hermes implements Intl on both platforms, so an empty zone here is a floor rather than an expected path: https://github.com/facebook/hermes/blob/main/doc/IntlAPIs.md
const UNKNOWN_TIMEZONE = 'UTC';

const UNKNOWN_LOCALE = 'en-US';

export function readDeviceRegion(): { readonly timezone: string; readonly locale: string } {
  const resolved = Intl.DateTimeFormat().resolvedOptions();
  return {
    timezone: resolved.timeZone === '' ? UNKNOWN_TIMEZONE : resolved.timeZone,
    locale: resolved.locale === '' ? UNKNOWN_LOCALE : resolved.locale,
  };
}

// Supabase row level security matches a row against auth.uid(), so ensure_profile writes the profile id itself and the client cannot choose it: https://supabase.com/docs/guides/database/postgres/row-level-security
export async function ensureProfile(
  call: EnsureProfileCall,
  session: Session,
): Promise<ProfileOutcome> {
  const provider = authProviderSchema.safeParse(session.user.app_metadata.provider);
  if (!provider.success) {
    logFailure('profile', 'The session does not say which provider it came from.');
    return { kind: 'failed', message: SOMETHING_WENT_WRONG };
  }

  const { timezone, locale } = readDeviceRegion();
  const { error } = await call({
    p_timezone: timezone,
    p_locale: locale,
    p_provider: provider.data,
  });

  if (error === null) {
    return { kind: 'ready' };
  }

  logFailure('profile', error.message);
  return { kind: 'failed', message: CHECK_YOUR_CONNECTION };
}
