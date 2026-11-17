import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { parseArgs } from 'node:util';
import {
  buildBaseline,
  findOrphans,
  findOverlong,
  NEW_FUNCTION_MAX_LINES,
  findRegressions,
  type Baseline,
  type FunctionComplexity,
} from './complexity-baseline.js';

const FALLOW = process.env['FALLOW_AUDIT_BIN'] ?? 'fallow';
const BASELINE_FILE = new URL('../complexity-baseline.json', import.meta.url);
const SCORE_EVERY_FUNCTION = [
  '--max-cyclomatic',
  '0',
  '--max-cognitive',
  '0',
  '--max-crap',
  '100000',
];
const REPORT_BUFFER_BYTES = 256 * 1024 * 1024;

/**
 * Scores every function with `fallow health` and reads its report whatever its exit status, because
 * it exits 1 whenever it reports a finding, and here every function is one.
 */
const measure = (): FunctionComplexity[] => {
  const [command = 'fallow', ...fixed] = FALLOW.split(' ').filter(Boolean);
  const run = spawnSync(
    command,
    [...fixed, 'health', '--complexity', ...SCORE_EVERY_FUNCTION, '--format', 'json', '--quiet'],
    { encoding: 'utf8', maxBuffer: REPORT_BUFFER_BYTES },
  );
  if (run.error) {
    process.stderr.write(`complexity: could not run ${command}: ${run.error.message}\n`);
    process.exit(1);
  }
  // fallow health exits 1 whenever it reports a finding, which is every function here.
  const report = JSON.parse(run.stdout) as { findings: FunctionComplexity[] };
  return report.findings;
};

const functions = measure();

const { values: flags } = parseArgs({
  args: process.argv.slice(2),
  options: { save: { type: 'boolean' } },
  strict: false,
});

if (flags.save) {
  const baseline = buildBaseline(functions);
  writeFileSync(BASELINE_FILE, `${JSON.stringify(baseline, null, 2)}\n`);
  process.stdout.write(`complexity: saved ${Object.keys(baseline).length} functions\n`);
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) as Baseline;
const regressions = findRegressions(baseline, functions);

for (const { key, was, now } of regressions) {
  process.stderr.write(
    `complexity: ${key} cyclomatic ${was.cyclomatic} -> ${now.cyclomatic}, cognitive ${was.cognitive} -> ${now.cognitive}, lines ${was.lines} -> ${now.lines}\n`,
  );
}

const overlong = findOverlong(baseline, functions);

for (const { key, lines } of overlong) {
  process.stderr.write(
    `complexity: ${key} is ${lines} lines; a new function stops at ${NEW_FUNCTION_MAX_LINES}\n`,
  );
}

if (overlong.length > 0) {
  process.stderr.write(
    `complexity: ${overlong.length} new function(s) run over ${NEW_FUNCTION_MAX_LINES} lines. Split them.\n`,
  );
}

const orphans = findOrphans(baseline, functions);

for (const key of orphans) {
  process.stderr.write(`complexity: ${key} is in the baseline and matches no function\n`);
}

if (orphans.length > 0) {
  process.stderr.write(
    `complexity: ${orphans.length} baseline key(s) match no function. The function moved or was renamed; run pnpm complexity:save.\n`,
  );
}

if (regressions.length > 0) {
  process.stderr.write(
    `complexity: ${regressions.length} function(s) got more complex or longer than the baseline. Simplify them; run pnpm complexity:save only after a function moved or was renamed.\n`,
  );
}

if (regressions.length > 0 || orphans.length > 0 || overlong.length > 0) {
  process.exit(1);
}

process.stdout.write(
  `complexity: ${Object.keys(baseline).length} baselined functions, none worse\n`,
);
