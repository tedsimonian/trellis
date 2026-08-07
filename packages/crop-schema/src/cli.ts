import process from 'node:process';

import { formatLintIssues, lintCropSet } from './lint.js';
import { loadCropRecords } from './load.js';

/**
 * Validates every curated crop record and prints what is wrong.
 *
 * Runs in CI, so the consistency linter is a test rather than a habit, per plan
 * section 7.7 point 3.
 */
const { records, failures } = await loadCropRecords();

for (const failure of failures) {
  console.error(`${failure.file}:`);
  console.error(failure.problem.replace(/^/gm, '  '));
  console.error('');
}

const issues = lintCropSet(records);
console.log(`Loaded ${String(records.length)} crop record${records.length === 1 ? '' : 's'}.`);
console.log(formatLintIssues(issues));

process.exitCode = failures.length > 0 || issues.length > 0 ? 1 : 0;
