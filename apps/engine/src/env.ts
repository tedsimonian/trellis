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
  /**
   * The push service's own credential, and the only optional one here.
   *
   * Expo Push requires an access token only where the Expo account has
   * enhanced security switched on, which is a setting on that account and not
   * anything this repository controls. Required would refuse to start a service
   * that would work; absent-and-ignored would make an account that switches it
   * on go silent with nothing raised. Optional and passed straight through is
   * the only shape that is honest about both.
   *
   * It is not `EXPO_TOKEN`, and `EXPO_TOKEN` is not what `expo` and `eas`
   * authenticate as either. The one in `.env` is a robot called
   * `trellis-claude` that authenticates and is authorized on nothing; the
   * working credential is the `Hostinger VPS` robot that the shell already
   * exports from `~/.config/expo/token`.
   */
  EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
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
