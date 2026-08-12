import process from 'node:process';

import { readRepositoryEnvFile } from '@trellis/config';
import { z } from 'zod';

/**
 * The prefix of a Supabase secret key.
 *
 * An allow list rather than a check that the publishable key was not pasted in,
 * because the failure a blocklist misses is the expensive one: the publishable
 * key reads under row level security and holds no INSERT, so an engine holding
 * it runs a whole pass, promotes nothing, and reports no error worth reading.
 * That is exactly the silent failure this slice exists to avoid.
 */
const SECRET_KEY_PREFIX = 'sb_secret_';

/**
 * What the engine needs before it may start.
 *
 * Parsed once at module load and never read piecemeal, so a missing credential
 * is a startup failure rather than a pass that gets halfway and stops.
 *
 * The gateway key is deliberately absent: `packages/agent` owns it, reads it
 * under its own name, and is the only thing in this repository allowed to. An
 * engine that parsed it would be naming the model layer's credential from
 * outside the model layer.
 */
const engineEnvSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().startsWith(SECRET_KEY_PREFIX),
});

export type EngineEnv = z.infer<typeof engineEnvSchema>;

/**
 * Reads the engine's own credentials.
 *
 * The real environment wins over the repository file, which is what lets a
 * deployed function carry its own values and a local run read the one `.env`
 * this repository keeps.
 *
 * @param source - The environment to read. Defaults to the real one, layered
 *   over the repository's file.
 * @returns The validated credentials.
 * @throws {Error} When a value is missing or malformed.
 */
export function loadEngineEnv(
  source: Readonly<Record<string, string | undefined>> = {
    ...readRepositoryEnvFile(),
    ...process.env,
  },
): EngineEnv {
  const parsed = engineEnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`The engine cannot start:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
