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

/**
 * The same schema with every field optional.
 *
 * Derived from `publicEnvSchema` rather than written again, so a field rule
 * cannot differ between the two. It exists for the production half of the
 * repository's `.env`, which the captain fills in over several sittings: a
 * production value that has not been recorded yet is absent rather than wrong,
 * and the sync to EAS should skip it and say so instead of refusing to run.
 *
 * This is not a way around the contract. A production build still resolves its
 * environment through `readPublicEnv`, so an environment that is still missing
 * a required value fails the build rather than shipping a half-configured app.
 */
const partialPublicEnvSchema = publicEnvSchema.partial();

/** The validated public environment, as both the build and the app see it. */
export type PublicEnv = z.infer<typeof publicEnvSchema>;

/** The same values, any of which may not have been recorded yet. */
export type PartialPublicEnv = z.infer<typeof partialPublicEnvSchema>;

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
 * The prefix every name in this contract carries.
 *
 * Expo's own convention: a variable named this way is inlined into the bundle,
 * which is the same statement the schema makes.
 */
const PUBLIC_KEY_PREFIX = 'EXPO_PUBLIC_';

/**
 * The prefix the repository's `.env` puts on the production copy of a value.
 *
 * The repository keeps one environment file and it now describes two
 * environments. The unprefixed names are development, which is what a local
 * build and the phone's development client read. The prefixed names are
 * production, which nothing reads locally and which exist only to be pushed to
 * the EAS `production` environment.
 */
const PRODUCTION_KEY_PREFIX = 'PROD_';

/**
 * Each contract name, against the name its production copy has in the `.env`.
 *
 * `EXPO_PUBLIC_SUPABASE_URL` becomes `PROD_SUPABASE_URL`, and so on. Derived
 * from the schema by the same rule for every field, so adding a value to the
 * contract gives it a production name at once and there is no second list to
 * keep in step.
 */
export const PRODUCTION_ENV_KEYS: Readonly<Record<keyof PublicEnv, string>> = Object.fromEntries(
  PUBLIC_ENV_KEYS.map((key) => [
    key,
    `${PRODUCTION_KEY_PREFIX}${key.slice(PUBLIC_KEY_PREFIX.length)}`,
  ]),
) as Record<keyof PublicEnv, string>;

/**
 * The key under which `app.config.ts` publishes the validated environment into
 * the Expo manifest, and under which the app reads it back.
 *
 * One constant, imported by both sides, so the two halves cannot disagree.
 */
export const PUBLIC_ENV_EXTRA_KEY = 'publicEnv';

/**
 * Runs one of the two schemas and turns a failure into one readable message.
 *
 * Shared so both readers report a problem the same way, whichever half of the
 * environment it came from.
 *
 * @param schema - The schema to apply.
 * @param source - Any record of names to values.
 * @param origin - Where the values came from, quoted in the failure message.
 * @returns The validated environment, stripped to the declared fields.
 * @throws {Error} When a value is missing or malformed.
 */
function parseEnvironment<T>(schema: z.ZodType<T>, source: unknown, origin: string): T {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    throw new Error(
      `Invalid Trellis app environment from ${origin}:\n${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}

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
  return parseEnvironment(publicEnvSchema, source, origin);
}

/**
 * Validates whatever of an environment has been recorded so far.
 *
 * Every field rule is the one `readPublicEnv` applies, and unknown keys are
 * stripped just the same, so nothing outside the allow list can travel. Only
 * the requirement that a value be present is relaxed. See
 * `partialPublicEnvSchema` for why that is safe.
 *
 * @param source - Any record of names to values.
 * @param origin - Where the values came from, quoted in the failure message.
 * @returns The validated values, with anything not yet recorded left out.
 * @throws {Error} When a value that is present is malformed.
 */
export function readPartialPublicEnv(source: unknown, origin: string): PartialPublicEnv {
  return parseEnvironment(partialPublicEnvSchema, source, origin);
}
