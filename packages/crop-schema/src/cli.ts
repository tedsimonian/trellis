import process from 'node:process';

import { formatLintIssues, lintCropSet } from './lint.js';
import { loadCropRecords } from './load.js';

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
