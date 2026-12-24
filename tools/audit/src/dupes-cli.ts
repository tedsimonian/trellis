import { spawnSync } from 'node:child_process';
import process from 'node:process';

const FAILURE = 1;
const SUCCESS = 0;
const FALLOW = process.env['FALLOW_AUDIT_BIN'] ?? 'fallow';
const BASELINE = 'tools/audit/dupes-baseline.json';
const REPORT_BUFFER_BYTES = 256 * 1024 * 1024;

interface CloneInstance {
  file: string;
  start_line: number;
  end_line: number;
}

interface CloneGroup {
  instances: CloneInstance[];
}

interface DupesReport {
  clone_groups: CloneGroup[];
}

/**
 * Reads Fallow's duplication report. Fallow 3.10.0 exits 0 even when clone groups remain, so the
 * report is the gate.
 */
function readReport(): DupesReport | null {
  const [command = 'fallow', ...fixed] = FALLOW.split(' ').filter(Boolean);
  const run = spawnSync(
    command,
    [...fixed, 'dupes', '--baseline', BASELINE, '--format', 'json', '--quiet'],
    { encoding: 'utf8', maxBuffer: REPORT_BUFFER_BYTES },
  );
  if (run.error) {
    process.stderr.write(`dupes: could not run ${command}: ${run.error.message}\n`);
    return null;
  }
  if (run.stdout.trim() === '') {
    process.stderr.write('dupes: Fallow wrote no duplication report\n');
    return null;
  }
  return JSON.parse(run.stdout) as DupesReport;
}

function reportGroup(group: CloneGroup): void {
  for (const instance of group.instances) {
    process.stderr.write(`dupes: ${instance.file}:${instance.start_line}-${instance.end_line}\n`);
  }
}

/**
 * Fails when Fallow finds a clone group the saved duplication baseline does not already hold.
 */
function dupesStatus(): number {
  const report = readReport();
  if (report === null) return FAILURE;
  if (report.clone_groups.length === 0) {
    process.stdout.write('dupes: no clone group outside the baseline\n');
    return SUCCESS;
  }
  for (const group of report.clone_groups) reportGroup(group);
  process.stderr.write(
    `dupes: ${String(report.clone_groups.length)} clone group(s) the baseline does not hold\n`,
  );
  return FAILURE;
}

process.exit(dupesStatus());
