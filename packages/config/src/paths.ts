import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The repository root, resolved from this file rather than from the working
 * directory, so every tool behaves the same however it was invoked.
 *
 * One definition, imported everywhere. Three copies of this line drifted the
 * first time a package moved a directory level, which is exactly the failure
 * mode a shared constant exists to prevent.
 */
export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** The enumeration catalogue, which is the source of truth for four generated artefacts. */
export const ENUM_SOURCE_DIR = path.join(REPO_ROOT, 'data/enums');

/** The curated crop records, one YAML file per crop. */
export const CROP_DIR = path.join(REPO_ROOT, 'data/crops');

/** Precomputed climate cells, holding zone and frost bands for a rounded coordinate. */
export const CLIMATE_DIR = path.join(REPO_ROOT, 'data/climate');

/** Committed weather recordings, replayed so a simulator run is reproducible. */
export const WEATHER_FIXTURE_DIR = path.join(REPO_ROOT, 'data/fixtures/weather');

/**
 * Committed reanalysis recordings at NOAA station coordinates.
 *
 * These exist so the frost derivation can be checked against the published
 * NOAA and USDA figures offline. See `docs/climate-validation.md`.
 */
export const CLIMATE_VALIDATION_FIXTURE_DIR = path.join(
  REPO_ROOT,
  'data/fixtures/climate-validation',
);

/** Example gardens, which is what `--space fixtures/...` resolves against. */
export const DATA_DIR = path.join(REPO_ROOT, 'data');

/**
 * The model registry: the curated entries, the pulled gateway catalogue and the
 * conformance measurement the router admits a model on.
 */
export const MODEL_REGISTRY_DIR = path.join(REPO_ROOT, 'data/models');

/** The Supabase migrations, applied in version order. `byMigrationOrder` in `@trellis/db` is that order. */
export const MIGRATIONS_DIR = path.join(REPO_ROOT, 'supabase/migrations');

/** The test-only `auth.uid()` shim, applied before the migrations on a plain PostgreSQL. */
export const AUTH_SHIM_PATH = path.join(REPO_ROOT, 'supabase/probes/auth-shim.sql');
