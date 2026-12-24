import { spawnSync } from 'node:child_process';
import process from 'node:process';

const FAILURE = 1;
const FALLOW = process.env['FALLOW_AUDIT_BIN'] ?? 'fallow';
const BASELINE = 'tools/audit/dupes-baseline.json';

/**
 * Fails when Fallow finds a clone group the saved duplication baseline does not already hold.
 */
function dupesStatus(): number {
  const [command = 'fallow', ...fixed] = FALLOW.split(' ').filter(Boolean);
  const run = spawnSync(command, [...fixed, 'dupes', '--baseline', BASELINE, '--fail-on-issues'], {
    stdio: 'inherit',
  });
  if (run.error) {
    process.stderr.write(`dupes: could not run ${command}: ${run.error.message}\n`);
  }
  return run.status ?? FAILURE;
}

process.exit(dupesStatus());
