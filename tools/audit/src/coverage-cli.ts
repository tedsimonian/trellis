import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const FAILURE = 1;
const FALLOW = process.env['FALLOW_AUDIT_BIN'] ?? 'fallow';
const REPORT_DIR = 'coverage';
const V8_DIR = path.join(REPORT_DIR, 'v8');
const SUMMARY_FILE = path.join(REPORT_DIR, 'coverage-summary.json');
const ISTANBUL_FILE = path.join(REPORT_DIR, 'coverage-final.json');
const FALLOW_COVERAGE_FILE = path.join(REPORT_DIR, 'fallow-coverage.json');
const C8_ARGS = [
  'report',
  '--all',
  '--reporter=json',
  '--reporter=json-summary',
  `--temp-directory=${V8_DIR}`,
  `--reports-dir=${REPORT_DIR}`,
  '--include=apps/**/*.ts',
  '--include=apps/**/*.tsx',
  '--include=packages/**/*.ts',
  '--include=tools/**/*.ts',
  '--include=landing/**/*.mjs',
  '--include=landing/**/*.js',
  '--exclude=**/*.test.ts',
  '--exclude=**/*.test.mjs',
  '--exclude=**/generated/**',
  '--exclude=**/*.config.*',
];

interface LineCount {
  readonly total: number;
  readonly covered: number;
}

interface FileCoverage {
  readonly lines: LineCount;
}

type CoverageSummary = Readonly<Record<string, FileCoverage>>;

interface Scope {
  readonly name: string;
  readonly floor: number;
  readonly holds: (file: string) => boolean;
}

const DOMAIN_LINE_FLOOR = 80;
const TASK_ENGINE_LINE_FLOOR = 80;
const CLIMATE_LINE_FLOOR = 50;
const WEATHER_LINE_FLOOR = 65;
const CROP_SCHEMA_LINE_FLOOR = 60;
const APP_LOGIC_LINE_FLOOR = 40;
const ENGINE_API_LINE_FLOOR = 70;
const WAITLIST_LINE_FLOOR = 70;

function underPackage(prefix: string, file: string): boolean {
  if (!file.startsWith(prefix)) return false;
  if (file.endsWith('.test.ts')) return false;
  return !file.includes('/generated/');
}

function isAppLogic(file: string): boolean {
  if (!underPackage('apps/app/src/', file)) return false;
  if (file.endsWith('.tsx')) return false;
  if (file.includes('/screens/')) return false;
  return !file.includes('/ui/');
}

function isEngineApi(file: string): boolean {
  if (file === 'apps/engine/src/http.ts') return true;
  if (file.startsWith('apps/engine/src/sign-in-identity/')) return true;
  if (file === 'apps/engine/src/sensors/handler.ts') return true;
  return file === 'apps/engine/src/sensors/connect.ts';
}

function isWaitlist(file: string): boolean {
  if (file === 'landing/waitlist.mjs') return true;
  return file === 'landing/api/waitlist.js';
}

const SCOPES: readonly Scope[] = [
  {
    name: 'domain',
    floor: DOMAIN_LINE_FLOOR,
    holds: (file) => underPackage('packages/domain/src/', file),
  },
  {
    name: 'task-engine',
    floor: TASK_ENGINE_LINE_FLOOR,
    holds: (file) => underPackage('packages/task-engine/src/', file),
  },
  {
    name: 'climate',
    floor: CLIMATE_LINE_FLOOR,
    holds: (file) => underPackage('packages/climate/src/', file),
  },
  {
    name: 'weather',
    floor: WEATHER_LINE_FLOOR,
    holds: (file) => underPackage('packages/weather/src/', file),
  },
  {
    name: 'crop-schema',
    floor: CROP_SCHEMA_LINE_FLOOR,
    holds: (file) => underPackage('packages/crop-schema/src/', file),
  },
  { name: 'app-logic', floor: APP_LOGIC_LINE_FLOOR, holds: isAppLogic },
  { name: 'engine-api', floor: ENGINE_API_LINE_FLOOR, holds: isEngineApi },
  { name: 'waitlist', floor: WAITLIST_LINE_FLOOR, holds: isWaitlist },
];

function repoPath(file: string): string {
  const root = process.cwd().split(path.sep).join('/');
  const normalised = file.split(path.sep).join('/');
  if (!normalised.startsWith(`${root}/`)) return normalised;
  return normalised.slice(root.length + 1);
}

function countedIn(summary: CoverageSummary, holds: (file: string) => boolean): LineCount {
  let total = 0;
  let covered = 0;
  for (const [file, data] of Object.entries(summary)) {
    if (file === 'total') continue;
    if (!holds(repoPath(file))) continue;
    total += data.lines.total;
    covered += data.lines.covered;
  }
  return { total, covered };
}

function linePercent(summary: CoverageSummary, holds: (file: string) => boolean): number {
  const counted = countedIn(summary, holds);
  if (counted.total === 0) return 0;
  return (100 * counted.covered) / counted.total;
}

/**
 * Writes an Istanbul report from the V8 dumps `pnpm test` left, including files the tests never
 * loaded, so an untested file counts against the floor.
 */
function writeReport(): number {
  if (!existsSync(V8_DIR)) {
    process.stderr.write(`coverage: run pnpm test first so ${V8_DIR} holds the V8 dumps\n`);
    return FAILURE;
  }
  const run = spawnSync('c8', C8_ARGS, { stdio: 'inherit' });
  if (run.error) process.stderr.write(`coverage: could not run c8: ${run.error.message}\n`);
  return run.status ?? FAILURE;
}

function checkFloors(summary: CoverageSummary): number {
  let failed = 0;
  for (const scope of SCOPES) {
    const pct = linePercent(summary, scope.holds);
    const line = `coverage: ${scope.name} ${pct.toFixed(1)}% lines (floor ${scope.floor}%)\n`;
    if (pct + Number.EPSILON < scope.floor) {
      process.stderr.write(line);
      failed += 1;
    } else {
      process.stdout.write(line);
    }
  }
  if (failed === 0) return 0;
  return FAILURE;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null) return false;
  return typeof value === 'object' && !Array.isArray(value);
}

function clampedNumber(value: number): number {
  if (value < 0) return 0;
  return value;
}

function clampArray(value: readonly unknown[]): unknown[] {
  return value.map(clampNegative);
}

function clampRecord(value: Record<string, unknown>): unknown {
  return Object.fromEntries(
    Object.entries(value).map(([key, nested]) => [key, clampNegative(nested)]),
  );
}

function clampNegative(value: unknown): unknown {
  if (typeof value === 'number') return clampedNumber(value);
  if (Array.isArray(value)) return clampArray(value);
  if (isRecord(value)) return clampRecord(value);
  return value;
}

/**
 * Writes a Fallow-readable copy of the Istanbul map. c8 records a missing column as -1, and Fallow
 * 3.10 reads columns as unsigned.
 */
function writeFallowCoverage(): void {
  const raw = JSON.parse(readFileSync(ISTANBUL_FILE, 'utf8')) as unknown;
  writeFileSync(FALLOW_COVERAGE_FILE, `${JSON.stringify(clampNegative(raw))}\n`);
}

function runFallowHealth(): ReturnType<typeof spawnSync> {
  const [command = 'fallow', ...fixed] = FALLOW.split(' ').filter(Boolean);
  return spawnSync(
    command,
    [
      ...fixed,
      'health',
      '--coverage',
      FALLOW_COVERAGE_FILE,
      '--format',
      'json',
      '--quiet',
      '--report-only',
    ],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  );
}

function healthFailed(run: ReturnType<typeof spawnSync>): boolean {
  if (run.error) {
    process.stderr.write(`coverage: could not run Fallow: ${run.error.message}\n`);
    return true;
  }
  if (run.status === 0) return false;
  process.stderr.write(String(run.stderr || run.stdout));
  return true;
}

function readIstanbulModel(stdout: string): boolean {
  const report = JSON.parse(stdout) as { summary?: { coverage_model?: string } };
  return report.summary?.coverage_model === 'istanbul';
}

/**
 * Asks Fallow to score CRAP from the measured map, and fails when Fallow cannot read that map.
 */
function fallowReadsCoverage(): number {
  writeFallowCoverage();
  const run = runFallowHealth();
  if (healthFailed(run)) return FAILURE;
  if (readIstanbulModel(String(run.stdout))) {
    process.stdout.write('coverage: Fallow scored CRAP from the measured map\n');
    return 0;
  }
  process.stderr.write('coverage: Fallow did not read the Istanbul map\n');
  return FAILURE;
}

function run(): number {
  if (writeReport() !== 0) return FAILURE;
  const summary = JSON.parse(readFileSync(SUMMARY_FILE, 'utf8')) as CoverageSummary;
  if (checkFloors(summary) !== 0) return FAILURE;
  return fallowReadsCoverage();
}

process.exit(run());
