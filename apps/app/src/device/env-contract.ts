import { z } from 'zod';

const GOOGLE_CLIENT_ID_SUFFIX = '.apps.googleusercontent.com';

const SUPABASE_PUBLISHABLE_KEY_PREFIX = 'sb_publishable_';

const POSTHOG_PROJECT_KEY_PREFIX = 'phc_';

const publicEnvSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.url(),

  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().startsWith(SUPABASE_PUBLISHABLE_KEY_PREFIX),

  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: z.string().endsWith(GOOGLE_CLIENT_ID_SUFFIX),

  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: z.string().endsWith(GOOGLE_CLIENT_ID_SUFFIX).optional(),

  EXPO_PUBLIC_APPLE_SIGN_IN: z.literal('enabled').optional(),

  EXPO_PUBLIC_POSTHOG_KEY: z.string().startsWith(POSTHOG_PROJECT_KEY_PREFIX).optional(),

  EXPO_PUBLIC_POSTHOG_HOST: z.url().optional(),

  EXPO_PUBLIC_ENGINE_URL: z.url().optional(),
});

const partialPublicEnvSchema = publicEnvSchema.partial();

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export type PartialPublicEnv = z.infer<typeof partialPublicEnvSchema>;

export const PUBLIC_ENV_KEYS: readonly (keyof PublicEnv)[] = Object.keys(
  publicEnvSchema.shape,
) as (keyof PublicEnv)[];

export const PUBLIC_ENV_EXTRA_KEY = 'publicEnv';

/**
 * Parses the values that may ship inside the app. The schema drops every key it does not declare,
 * and its prefixes refuse a Supabase secret key and a PostHog personal or secret key, which differ
 * from the keys a client may carry only by their prefix.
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

export function readPublicEnv(source: unknown, origin: string): PublicEnv {
  return parseEnvironment(publicEnvSchema, source, origin);
}

export function readPartialPublicEnv(source: unknown, origin: string): PartialPublicEnv {
  return parseEnvironment(partialPublicEnvSchema, source, origin);
}
