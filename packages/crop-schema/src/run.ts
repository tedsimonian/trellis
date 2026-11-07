import { formatLintIssues, lintCropSet } from './lint.js';
import { loadCropRecords, type CropLoadFailure } from './load.js';

const SUCCESS = 0;
const FAILURE = 1;

function reportFailures(failures: readonly CropLoadFailure[]): void {
  for (const failure of failures) {
    console.error(`${failure.file}:`);
    console.error(failure.problem.replace(/^/gm, '  '));
    console.error('');
  }
}

function recordCount(count: number): string {
  return `${String(count)} crop record${count === 1 ? '' : 's'}`;
}

export async function run(): Promise<number> {
  const { records, failures } = await loadCropRecords();
  reportFailures(failures);

  const issues = lintCropSet(records);
  console.log(`Loaded ${recordCount(records.length)}.`);
  console.log(formatLintIssues(issues));

  return failures.length > 0 || issues.length > 0 ? FAILURE : SUCCESS;
}
