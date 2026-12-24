import { loadCatalogue } from './load.js';

const SUCCESS = 0;
const FAILURE = 1;

export async function run(): Promise<number> {
  const { records, failures } = await loadCatalogue();
  for (const failure of failures) {
    console.error(`${failure.file}:`);
    console.error(failure.problem.replace(/^/gm, '  '));
    console.error('');
  }
  console.log(`Loaded ${String(records.length)} catalogue records.`);
  return failures.length > 0 ? FAILURE : SUCCESS;
}
