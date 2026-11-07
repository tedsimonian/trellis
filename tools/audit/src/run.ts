import { execFileSync, spawnSync } from 'node:child_process';
import process from 'node:process';

import { withoutMovedLines } from './moved-lines.js';

const FAILURE = 1;

// Why the audit reads a rename-detected diff rather than calling fallow straight: decisions/0007.
// Why it also drops lines that only moved: decisions/0084.
const FALLOW = process.env['FALLOW_AUDIT_BIN'] ?? 'fallow';

function baseFrom(argv: readonly string[]): string | undefined {
  const flagged = argv.indexOf('--base');
  if (flagged !== -1) return argv[flagged + 1];
  const inlined = argv.find((argument) => argument.startsWith('--base='));
  if (inlined !== undefined) return inlined.slice('--base='.length);
  return git(['merge-base', 'HEAD', 'origin/main']).trim();
}

function git(gitArgs: string[]): string {
  return execFileSync('git', gitArgs, { encoding: 'utf8', maxBuffer: Number.POSITIVE_INFINITY });
}

function untrackedAdditions(): string[] {
  const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);
  // git diff --no-index exits 1 when the two paths differ, which is every time here.
  return untracked.map(
    (file) =>
      spawnSync('git', ['diff', '-M', '-U0', '--no-color', '--no-index', '--', '/dev/null', file], {
        encoding: 'utf8',
        maxBuffer: Number.POSITIVE_INFINITY,
      }).stdout,
  );
}

function auditStatus(base: string): number {
  const diff = withoutMovedLines(
    [git(['diff', '-M', '-U0', '--no-color', base]), ...untrackedAdditions()].join(''),
  );
  const [command = 'fallow', ...fixed] = FALLOW.split(' ').filter(Boolean);
  const audit = spawnSync(command, [...fixed, 'audit', '--base', base, '--diff-stdin'], {
    input: diff,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (audit.error) {
    process.stderr.write(`audit: could not run ${command}: ${audit.error.message}\n`);
  }
  return audit.status ?? FAILURE;
}

export function run(argv: readonly string[]): Promise<number> {
  const base = baseFrom(argv);
  if (base === undefined || base === '') {
    process.stderr.write('audit: --base was given without a commit\n');
    return Promise.resolve(FAILURE);
  }
  return Promise.resolve(auditStatus(base));
}
