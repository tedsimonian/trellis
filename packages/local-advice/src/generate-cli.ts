import { runCommandLine } from '@trellis/config';

import { generatedLocalAdviceDrift, writeGeneratedLocalAdviceRecords } from './generate.js';

const SUCCESS = 0;
const FAILURE = 1;

async function run(argv: readonly string[]): Promise<number> {
  const command = argv[2];
  if (command === 'generate') {
    await writeGeneratedLocalAdviceRecords();
    console.log('Wrote packages/local-advice/src/generated/records.ts from data/local-advice.');
    return SUCCESS;
  }
  if (command === 'check') {
    const drifted = await generatedLocalAdviceDrift();
    if (drifted === null) {
      console.log('Generated local advice records match data/local-advice. No drift.');
      return SUCCESS;
    }
    console.error('Generated local advice records are out of date or were edited by hand:');
    console.error(`  ${drifted}`);
    console.error('\nRun pnpm generate.');
    return FAILURE;
  }
  console.error('usage: local-advice-generate <generate|check>');
  return FAILURE;
}

await runCommandLine(run);
