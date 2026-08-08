import { z } from 'zod';

/**
 * The suffix every Google OAuth client identifier carries.
 *
 * Checked rather than assumed, because the three Google values in the
 * environment look alike and pasting the wrong one produces an
 * `invalid_client` failure on the device, a long way from the mistake.
 */
const GOOGLE_CLIENT_ID_SUFFIX = '.apps.googleusercontent.com';

/**
 * The Supabase publishable key prefix.
 *
 * Supabase issues two keys per project: a publishable one that is designed to
 * ship inside a client, and a secret one that is not. They differ only by
 * prefix, so this check is what stops the secret key being pasted into a value
 * that reaches the app bundle. Plan section 11.4 makes that a rule.
 */
const SUPABASE_PUBLISHABLE_KEY_PREFIX = 'sb_publishable_';

/**
 * Everything the app bundle is allowed to carry, and nothing else.
 *
 * Plan section 11.4: the app holds only the Supabase address and its
 * publishable key. Provider keys, the gateway key and the Supabase secret key
 * live in `apps/engine`, because anything that costs money is called from
 * where the money is spent.
 *
 * The schema is the allow list. Zod strips unknown keys, so handing this the
 * whole of `process.env` yields exactly these fields and no secret can travel
 * with them by accident.
 */
const publicEnvSchema = z.object({
  /** The hosted Supabase project's REST and auth address. */
  EXPO_PUBLIC_SUPABASE_URL: z.url(),

  /** The publishable key, which is safe in a client and is scoped by row level security. */
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().startsWith(SUPABASE_PUBLISHABLE_KEY_PREFIX),

  /**
   * The web OAuth client, registered with Supabase as the accepted audience.
   *
   * This is the value passed to `GoogleSignin.configure`, on Android as well as
   * iOS. Google mints the ID token with this client as its audience, and
   * Supabase accepts the token only because it recognises that audience.
   */
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: z.string().endsWith(GOOGLE_CLIENT_ID_SUFFIX),

  /**
   * The Android OAuth client, which names the package and the signing
   * certificate fingerprint of the build that is allowed to sign in.
   *
   * Optional because it cannot exist until a build exists: the fingerprint it
   * needs is created by the first EAS build. Nothing reads this value at run
   * time, because Google Play Services resolves its own client from the
   * package name and the certificate that signed the running app. It is
   * recorded so the build is traceable to the OAuth client that authorises it,
   * and so supplying it later is one environment value rather than a change to
   * this file.
   */
  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: z.string().endsWith(GOOGLE_CLIENT_ID_SUFFIX).optional(),
});

/** The validated public environment, as both the build and the app see it. */
export type PublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * The variable names the schema accepts, in declaration order.
 *
 * Derived from the schema rather than written twice, so the sync to EAS cannot
 * fall behind the contract.
 */
export const PUBLIC_ENV_KEYS: readonly (keyof PublicEnv)[] = Object.keys(
  publicEnvSchema.shape,
) as (keyof PublicEnv)[];

/**
 * The key under which `app.config.ts` publishes the validated environment into
 * the Expo manifest, and under which the app reads it back.
 *
 * One constant, imported by both sides, so the two halves cannot disagree.
 */
export const PUBLIC_ENV_EXTRA_KEY = 'publicEnv';

/**
 * Validates a candidate environment, failing loudly rather than at the first
 * request that needed a value.
 *
 * @param source - Any record of names to values. `process.env` at build time,
 *   the Expo manifest's `extra` block at run time.
 * @param origin - Where the values came from, quoted in the failure message so
 *   a reader knows which half of the contract broke.
 * @returns The validated environment, stripped to the declared fields.
 * @throws {Error} When a required value is missing or malformed.
 */
export function readPublicEnv(source: unknown, origin: string): PublicEnv {
  const parsed = publicEnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(
      `Invalid Trellis app environment from ${origin}:\n${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}
