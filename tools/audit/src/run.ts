import { execFileSync, spawnSync } from 'node:child_process';
import process from 'node:process';
import { parseArgs } from 'node:util';

import { withoutMovedLines } from './moved-lines.js';

const FAILURE = 1;

// Why the audit reads a rename-detected diff rather than calling fallow straight: decisions/0007.
// Why it also drops lines that only moved: decisions/0084.
const FALLOW = process.env['FALLOW_AUDIT_BIN'] ?? 'fallow';

function baseFrom(argv: readonly string[]): string {
  const { values } = parseArgs({ args: [...argv.slice(2)], options: { base: { type: 'string' } } });
  return values.base ?? git(['merge-base', 'HEAD', 'origin/main']).trim();
}

function git(gitArgs: string[]): string {
  return execFileSync('git', gitArgs, { encoding: 'utf8', maxBuffer: Number.POSITIVE_INFINITY });
}

/**
 * Diffs each untracked file against `/dev/null`, since `git diff <base>` gives no hunk for a file
 * git does not track. It reads the output and not the exit status, which is 1 whenever two paths
 * differ.
 */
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

/**
 * Runs `fallow audit` on a rename-detected diff with the lines that only moved dropped. fallow keys
 * its base findings on the file path, so a function in a renamed file, or one moved between files,
 * would otherwise be reported as new.
 */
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
  if (base === '') {
    process.stderr.write('audit: --base was given without a commit\n');
    return Promise.resolve(FAILURE);
  }
  return Promise.resolve(auditStatus(base));
}
