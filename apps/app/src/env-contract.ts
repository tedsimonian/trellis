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
 * The prefix a PostHog project key carries.
 *
 * PostHog issues three kinds of key and they are told apart by prefix. A project
 * key is `phc_`, it is designed to ship inside a client, and it can write events
 * and read flags for one project and nothing else. A personal key and a project
 * secret key each carry a different prefix, and both can read and change things
 * a client has no business touching. So this check is the same guard the
 * Supabase one above is: it is what stops a key that must never leave a server
 * being pasted into a value that reaches the app bundle.
 */
const POSTHOG_PROJECT_KEY_PREFIX = 'phc_';

/**
 * Everything the app bundle is allowed to carry, and nothing else.
 *
 * Plan section 11.4: the app holds only the Supabase address and its
 * publishable key. Provider keys, the gateway key and the Supabase secret key
 * live in `apps/engine`, because anything that costs money is called from
 * where the money is spent.
 *
 * The PostHog pair is a deliberate extension of that, taken on 25 August 2026
 * when the captain asked for the product to measure itself. It holds because it
 * is the same kind of value the Supabase pair is: an address, and a key whose
 * whole design is to ship inside a client. Both are checked for the prefix that
 * tells them apart from the keys of the same service that must not, so the rule
 * being extended is "only what is public may travel" rather than "only these
 * two names may travel".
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

  /**
   * The PostHog project key, which is what the measurements are recorded
   * against.
   *
   * Optional, and absent is the state every build there has ever been is in.
   * The app treats no key as "this build does not measure itself": nothing is
   * queued, nothing is asked and no flag is ever on, which is exactly how the
   * product behaved before any of it existed. So this is not a value that has
   * to be filled in for a build to work, and a build without it is a supported
   * build rather than a broken one. See `apps/app/src/analytics/`.
   */
  EXPO_PUBLIC_POSTHOG_KEY: z.string().startsWith(POSTHOG_PROJECT_KEY_PREFIX).optional(),

  /**
   * Which PostHog to talk to.
   *
   * Stated rather than defaulted, and optional beside the key: the service runs
   * a United States cloud and a European Union one at different addresses, and a
   * default here would decide which side of that line a gardener's measurements
   * land on without anybody choosing. Both halves have to be recorded before
   * anything is sent, which is what makes that a choice rather than an omission.
   */
  EXPO_PUBLIC_POSTHOG_HOST: z.url().optional(),

  /**
   * Where `apps/engine` answers, which the app calls in exactly one place.
   *
   * Deleting an account has to take the sign-in identity too, and that call
   * needs Supabase's admin API and the secret key, which this contract keeps out
   * of the bundle. So the phone asks the engine to do it and this is the address
   * it asks; `packages/domain/src/identity.ts` holds the whole argument and the
   * path, so only the host is a value.
   *
   * Optional for the reason the Android client is: it cannot exist until the
   * engine is deployed, and every other surface in the app works without it. Its
   * absence is never silent, though. A deletion that cannot reach the engine
   * stops with the gardener's sign-in intact, says so on the confirmation
   * screen, and writes the reason to the log, which is the same answer they get
   * from an engine that is simply out of reach.
   */
  EXPO_PUBLIC_ENGINE_URL: z.url().optional(),
});

/**
 * The same schema with every field optional.
 *
 * Derived from `publicEnvSchema` rather than written again, so a field rule
 * cannot differ between the two. It exists for `.env.production`, which the
 * captain fills in over several sittings: a production value that has not been
 * recorded yet is absent rather than wrong, and the sync to EAS should skip it
 * and say so instead of refusing to run.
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
