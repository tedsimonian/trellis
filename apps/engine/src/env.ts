import process from 'node:process';

import { loadEnv, readRepositoryEnvFile } from '@trellis/config';
import { z } from 'zod';

const SECRET_KEY_PREFIX = 'sb_secret_';

const engineEnvSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().startsWith(SECRET_KEY_PREFIX),
  EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
  TRELLIS_SENSOR_SECRET_KEY: z.string().min(1).optional(),
});

export type EngineEnv = z.infer<typeof engineEnvSchema>;

export class CredentialsReadFailed extends Error {}

/**
 * Reads the engine's credentials and refuses any Supabase key but a secret one. A publishable key
 * reads under row level security and holds no INSERT, so an engine holding one would run a whole
 * pass and write nothing.
 */
export function loadEngineEnv(
  source: Readonly<Record<string, string | undefined>> = {
    ...readRepositoryEnvFile(),
    ...process.env,
  },
): EngineEnv {
  const parsed = engineEnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new CredentialsReadFailed(`The engine cannot start:\n${z.prettifyError(parsed.error)}`);
  }
  loadEnv();
  return parsed.data;
}
