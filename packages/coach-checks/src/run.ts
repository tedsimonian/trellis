import { caseFaults } from './admit-case.js';
import { loadCoachEvals } from './load.js';

const SUCCESS = 0;
const FAILURE = 1;

function caseCount(count: number): string {
  return `${String(count)} coach eval case${count === 1 ? '' : 's'}`;
}

export async function run(): Promise<number> {
  const dataset = await loadCoachEvals();
  const faults = dataset.cases.flatMap((evalCase) => caseFaults(evalCase));
  console.log(`Checked ${caseCount(dataset.cases.length)}.`);
  if (faults.length === 0) return SUCCESS;
  console.error('Coach advice that the checks did not treat as expected:\n');
  for (const fault of faults) console.error(`  ${fault}`);
  return FAILURE;
}
