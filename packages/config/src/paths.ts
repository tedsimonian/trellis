import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export const ENUM_SOURCE_DIR = path.join(REPO_ROOT, 'data/enums');

export const CROP_DIR = path.join(REPO_ROOT, 'data/crops');

export const CLIMATE_DIR = path.join(REPO_ROOT, 'data/climate');

export const WEATHER_FIXTURE_DIR = path.join(REPO_ROOT, 'data/fixtures/weather');

/** At NOAA station coordinates, so the frost derivation can be checked against published NOAA and USDA figures. */
export const CLIMATE_VALIDATION_FIXTURE_DIR = path.join(
  REPO_ROOT,
  'data/fixtures/climate-validation',
);

export const DATA_DIR = path.join(REPO_ROOT, 'data');

export const MODEL_REGISTRY_DIR = path.join(REPO_ROOT, 'data/models');

// The Supabase CLI applies these in version order, the leading digits, so `00325_` is later than `0032_`.
export const MIGRATIONS_DIR = path.join(REPO_ROOT, 'supabase/migrations');
