import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseEnv } from 'node:util';

import { z } from 'zod';

import { REPO_ROOT } from './paths.js';

/** Open-Meteo's free tier is non-commercial use only. https://open-meteo.com/en/terms */
const DEFAULT_FORECAST_HOST = 'https://api.open-meteo.com';

const DEFAULT_ARCHIVE_HOST = 'https://archive-api.open-meteo.com';

const DEFAULT_ENSEMBLE_HOST = 'https://ensemble-api.open-meteo.com';

const DEFAULT_REQUEST_TIMEOUT_MS = 20_000;

export const frostProviderSchema = z.enum(['multi_model', 'ensemble']);

const ENSEMBLE_IS_NOT_WIRED =
  'TRELLIS_FROST_PROVIDER=ensemble is refused: nothing calls the ensemble endpoint. ' +
  'The forecast is the same four national models either way, so this setting only regrades ' +
  'that reading on the ensemble bands, where one model in four falls short of elevated and ' +
  'no frost card is raised. See decisions/0006.';

const SENSOR_SECRET_KEY_BYTES = 32;

const SENSOR_SECRET_KEY_FORMAT =
  'TRELLIS_SENSOR_SECRET_KEY must be 32 random bytes in base64, such as the output of `openssl rand -base64 32`.';

const BASE64_ALPHABET = /^[A-Za-z0-9+/]+={0,2}$/;

function isSensorSecretKey(value: string): boolean {
  return (
    BASE64_ALPHABET.test(value) && Buffer.from(value, 'base64').length === SENSOR_SECRET_KEY_BYTES
  );
}

const envSchema = z.object({
  TRELLIS_FORECAST_HOST: z.url().default(DEFAULT_FORECAST_HOST),
  TRELLIS_ARCHIVE_HOST: z.url().default(DEFAULT_ARCHIVE_HOST),
  TRELLIS_ENSEMBLE_HOST: z.url().default(DEFAULT_ENSEMBLE_HOST),
  TRELLIS_FROST_PROVIDER: frostProviderSchema
    .default('multi_model')
    .refine((provider) => provider !== 'ensemble', ENSEMBLE_IS_NOT_WIRED),
  TRELLIS_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(DEFAULT_REQUEST_TIMEOUT_MS),
  TRELLIS_OPEN_METEO_API_KEY: z.string().min(1).optional(),
  TRELLIS_SENSOR_SECRET_KEY: z
    .string()
    .refine(isSensorSecretKey, SENSOR_SECRET_KEY_FORMAT)
    .optional(),
});

export type TrellisEnv = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): TrellisEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

const SENSOR_SECRET_KEY_ABSENT = `TRELLIS_SENSOR_SECRET_KEY is not set, so the engine cannot seal or open a gardener's sensor keys. ${SENSOR_SECRET_KEY_FORMAT}`;

export function sensorSecretKeyOf(settings: TrellisEnv): Buffer {
  const encoded = settings.TRELLIS_SENSOR_SECRET_KEY;
  if (encoded === undefined) throw new Error(SENSOR_SECRET_KEY_ABSENT);
  return Buffer.from(encoded, 'base64');
}

export type RepositoryEnvFile = 'development' | 'production';

export const REPOSITORY_ENV_FILE_NAMES: Readonly<Record<RepositoryEnvFile, string>> = {
  development: '.env',
  production: '.env.production',
};

// Not loaded into `process.env`: the Expo token in the development file would change which account `eas` uses.
export function readRepositoryEnvFile(
  which: RepositoryEnvFile = 'development',
): Record<string, string | undefined> {
  try {
    return parseEnv(readFileSync(path.join(REPO_ROOT, REPOSITORY_ENV_FILE_NAMES[which]), 'utf8'));
  } catch {
    return {};
  }
}
