import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export const ENUM_SOURCE_DIR = path.join(REPO_ROOT, 'data/enums');

export const CROP_DIR = path.join(REPO_ROOT, 'data/crops');

export const CATALOGUE_DIR = path.join(REPO_ROOT, 'data/catalogue');

export const CLIMATE_DIR = path.join(REPO_ROOT, 'data/climate');

export const LOCAL_ADVICE_DIR = path.join(REPO_ROOT, 'data/local-advice');

export const WEATHER_FIXTURE_DIR = path.join(REPO_ROOT, 'data/fixtures/weather');

export const DATA_DIR = path.join(REPO_ROOT, 'data');

export const COACH_EVAL_FILE = path.join(REPO_ROOT, 'data/coach-advice/evals.json');

export const MIGRATIONS_DIR = path.join(REPO_ROOT, 'supabase/migrations');
