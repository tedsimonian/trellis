import process from 'node:process';

import { z } from 'zod';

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
