import { execFileSync, spawnSync } from 'node:child_process';
import process from 'node:process';

// Why the audit reads a rename-detected diff rather than calling fallow straight: decisions/0007.
const FALLOW = process.env['FALLOW_AUDIT_BIN'] ?? 'fallow';

const flagged = process.argv.indexOf('--base');

const base =
  flagged === -1
    ? execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { encoding: 'utf8' }).trim()
    : process.argv[flagged + 1];

if (base === undefined || base === '') {
  process.stderr.write('audit: --base was given without a commit\n');
  process.exit(1);
}

const diff = execFileSync('git', ['diff', '-M', '--no-color', base], {
  encoding: 'utf8',
  maxBuffer: Number.POSITIVE_INFINITY,
});

const [command = 'fallow', ...fixed] = FALLOW.split(' ');

const run = spawnSync(command, [...fixed, 'audit', '--base', base, '--diff-stdin'], {
  input: diff,
  stdio: ['pipe', 'inherit', 'inherit'],
});

process.exit(run.status ?? 1);
