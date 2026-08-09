import type { Session } from '@supabase/supabase-js';

/**
 * What creating the profile row did.
 *
 * Only two answers. The row either exists after this or it does not, and there
 * is no third state where the app carries on and hopes.
 */
export type ProfileOutcome =
  { readonly kind: 'ready' } | { readonly kind: 'failed'; readonly message: string };

/** Everything `ensure_profile` takes, gathered at the sign-in edge. */
export interface EnsureProfileArgs {
  /** The IANA zone the phone is set to, such as `Asia/Seoul`. */
  readonly p_timezone: string;
  /** The BCP 47 tag the phone is set to, such as `en-US`. */
  readonly p_locale: string;
  /** Which provider the session came from. The database rejects anything outside its own enumeration. */
  readonly p_provider: string;
}

/**
 * The one thing this module needs from the Supabase client.
 *
 * Narrowed to a single call rather than taking the client, so the sign-in
 * behaviour can be driven in a test without a React Native runtime behind it.
 */
export type EnsureProfileCall = (
  args: EnsureProfileArgs,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * The zone recorded when the runtime cannot name the phone's own.
 *
 * `profiles.timezone` is NOT NULL, so something has to be written. UTC is the
 * zone that means "no offset was known" rather than a guess at where the
 * gardener is, and the profile is theirs to correct. Hermes ships Intl on both
 * platforms, so this is a floor and not an expected path.
 */
const UNKNOWN_TIMEZONE = 'UTC';

/**
 * The locale recorded when the runtime cannot name the phone's own.
 *
 * Matches the column's own default, which is what the database would have
 * written had the value been left out.
 */
const UNKNOWN_LOCALE = 'en-US';

/**
 * Reads the phone's own time zone and locale.
 *
 * Read from the runtime rather than defaulted in SQL, because the phone is the
 * only thing that knows where the garden is. A profile created with a
 * substituted zone schedules a gardener's frost dates against the wrong day,
 * which is the kind of quiet wrongness this product does not ship.
 *
 * @returns The zone and locale the phone reports.
 */
export function readDeviceRegion(): { readonly timezone: string; readonly locale: string } {
  const resolved = Intl.DateTimeFormat().resolvedOptions();
  return {
    timezone: resolved.timeZone === '' ? UNKNOWN_TIMEZONE : resolved.timeZone,
    locale: resolved.locale === '' ? UNKNOWN_LOCALE : resolved.locale,
  };
}

/**
 * Creates the signed-in gardener's profile row, if they do not have one yet.
 *
 * Signing in creates an auth user and nothing else, and every row the product
 * owns keys on `profiles.id`. This is the call that turns an auth user into an
 * account with a garden behind it.
 *
 * The row's id is not sent and cannot be: `ensure_profile` writes `auth.uid()`
 * itself. That matters, because `profiles.id` has to equal the auth user for
 * any row level security policy to match, and a client that chose the id could
 * choose it wrong and produce a profile nobody can see.
 *
 * Idempotent by design. A second sign-in inserts nothing and overwrites
 * nothing, so calling it on every sign-in is correct and costs one round trip.
 *
 * @param call - How to reach the `ensure_profile` function.
 * @param session - The session that has just been established.
 * @returns Whether the gardener now has a profile row.
 */
export async function ensureProfile(
  call: EnsureProfileCall,
  session: Session,
): Promise<ProfileOutcome> {
  const provider = session.user.app_metadata.provider;
  if (provider === undefined || provider === '') {
    // Unreachable through Google sign-in, and worth naming rather than
    // defaulting: `first_auth_provider` is sticky, and a wrong one tells a
    // returning gardener to sign in the way they never did.
    return { kind: 'failed', message: 'The session does not say which provider it came from.' };
  }

  const { timezone, locale } = readDeviceRegion();
  const { error } = await call({ p_timezone: timezone, p_locale: locale, p_provider: provider });

  return error === null ? { kind: 'ready' } : { kind: 'failed', message: error.message };
}
