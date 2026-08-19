import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseEnv } from 'node:util';

import { z } from 'zod';

import { REPO_ROOT } from './paths.js';

/**
 * Open-Meteo's free endpoint host.
 *
 * The free tier carries a non-commercial licence. See docs/licensing.md, which
 * is a release gate and not a footnote: the moment Trellis charges for a
 * subscription, this host must change and a commercial key must be present.
 */
const DEFAULT_FORECAST_HOST = 'https://api.open-meteo.com';

/** The archive endpoint, which serves ERA5 and ERA5-Land reanalysis rather than a forecast. */
const DEFAULT_ARCHIVE_HOST = 'https://archive-api.open-meteo.com';

/** The ensemble endpoint, used only on the paid path where the 50 members are affordable. */
const DEFAULT_ENSEMBLE_HOST = 'https://ensemble-api.open-meteo.com';

/**
 * How long a request may take before it is abandoned.
 *
 * Bounded on purpose. An unbounded fetch against a public API is how a
 * simulator run turns into a hang with no output.
 */
const DEFAULT_REQUEST_TIMEOUT_MS = 20_000;

/**
 * Which frost probability path runs.
 *
 * `multi_model` counts how many of four national models predict a frost, which
 * is free and quantised to five values. `ensemble` counts members of a 50
 * member ensemble, which is finer grained and paid. Both sit behind one
 * interface, so this is the whole of the switch.
 */
export const frostProviderSchema = z.enum(['multi_model', 'ensemble']);
export type FrostProvider = z.infer<typeof frostProviderSchema>;

/**
 * Where weather comes from.
 *
 * `auto` picks per requested date: a live forecast when the date is inside the
 * forecast horizon, the reanalysis archive when it is in the past, and a
 * committed recording otherwise. The explicit values force one source, which is
 * what tests and offline runs need.
 */
export const weatherSourceSchema = z.enum(['auto', 'live', 'archive', 'fixture']);
export type WeatherSource = z.infer<typeof weatherSourceSchema>;

const envSchema = z.object({
  TRELLIS_FORECAST_HOST: z.url().default(DEFAULT_FORECAST_HOST),
  TRELLIS_ARCHIVE_HOST: z.url().default(DEFAULT_ARCHIVE_HOST),
  TRELLIS_ENSEMBLE_HOST: z.url().default(DEFAULT_ENSEMBLE_HOST),
  TRELLIS_FROST_PROVIDER: frostProviderSchema.default('multi_model'),
  TRELLIS_WEATHER_SOURCE: weatherSourceSchema.default('auto'),
  TRELLIS_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(DEFAULT_REQUEST_TIMEOUT_MS),
  /**
   * Present only on a paid Open-Meteo plan. Its absence is what keeps the
   * ensemble path off by default, and its presence is not on its own a licence
   * to charge for the product. See docs/licensing.md.
   */
  TRELLIS_OPEN_METEO_API_KEY: z.string().min(1).optional(),
});

export type TrellisEnv = z.infer<typeof envSchema>;

/**
 * Parses the environment once, failing loudly rather than at the first bad request.
 *
 * @param source - The environment to read. Defaults to the real one.
 * @returns The validated configuration, with every default applied.
 * @throws {Error} When a variable is present but malformed.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): TrellisEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

/**
 * Which of the repository's two environment files to read.
 *
 * The two files hold the same names and describe different environments, so
 * the file is the whole of the separation between them. Naming one of these
 * rather than passing a filename means a caller cannot reach a third file, and
 * cannot reach the production one by a typo.
 */
export type RepositoryEnvFile = 'development' | 'production';

/**
 * Each environment against the file at the repository root that holds it.
 *
 * One table, so the two readers and the sync to EAS name the same files.
 *
 * Exported because a command that refuses for want of a value has to name the
 * file the reader must go and fill in, and a second copy of these two names is
 * a second thing to keep in step.
 */
export const REPOSITORY_ENV_FILE_NAMES: Readonly<Record<RepositoryEnvFile, string>> = {
  development: '.env',
  production: '.env.production',
};

/**
 * Reads one of the repository's environment files, when there is one.
 *
 * Parsed rather than loaded into `process.env`, deliberately. The development
 * file holds an Expo access token for a different organisation, and pushing it
 * into the process would change which account `expo` and `eas` authenticate as.
 *
 * There is no file at all wherever the repository is not: a deployed function
 * carries its own environment and this returns nothing rather than failing.
 *
 * @param which - The environment whose file to read. The development one by
 *   default, because that is the only file anything in this workspace reads
 *   outside the sync to EAS.
 * @returns The file's variables, or nothing when there is no file.
 */
export function readRepositoryEnvFile(
  which: RepositoryEnvFile = 'development',
): Record<string, string | undefined> {
  try {
    return parseEnv(readFileSync(path.join(REPO_ROOT, REPOSITORY_ENV_FILE_NAMES[which]), 'utf8'));
  } catch {
    return {};
  }
}
