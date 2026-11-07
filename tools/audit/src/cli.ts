import { execFileSync, spawnSync } from 'node:child_process';
import process from 'node:process';

import { withoutMovedLines } from './moved-lines.js';

// Why the audit reads a rename-detected diff rather than calling fallow straight: decisions/0007.
// Why it also drops lines that only moved: decisions/0084.
const FALLOW = process.env['FALLOW_AUDIT_BIN'] ?? 'fallow';

const flagged = process.argv.indexOf('--base');
const inlined = process.argv.find((argument) => argument.startsWith('--base='));

const base =
  flagged !== -1
    ? process.argv[flagged + 1]
    : inlined !== undefined
      ? inlined.slice('--base='.length)
      : execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { encoding: 'utf8' }).trim();

if (base === undefined || base === '') {
  process.stderr.write('audit: --base was given without a commit\n');
  process.exit(1);
}

const git = (argv: string[]) =>
  execFileSync('git', argv, { encoding: 'utf8', maxBuffer: Number.POSITIVE_INFINITY });

const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);

// git diff --no-index exits 1 when the two paths differ, which is every time here.
const added = untracked.map(
  (file) =>
    spawnSync('git', ['diff', '-M', '-U0', '--no-color', '--no-index', '--', '/dev/null', file], {
      encoding: 'utf8',
      maxBuffer: Number.POSITIVE_INFINITY,
    }).stdout,
);

const diff = withoutMovedLines([git(['diff', '-M', '-U0', '--no-color', base]), ...added].join(''));

const [command = 'fallow', ...fixed] = FALLOW.split(' ').filter(Boolean);

const run = spawnSync(command, [...fixed, 'audit', '--base', base, '--diff-stdin'], {
  input: diff,
  stdio: ['pipe', 'inherit', 'inherit'],
});

if (run.error) {
  process.stderr.write(`audit: could not run ${command}: ${run.error.message}\n`);
}

process.exit(run.status ?? 1);
