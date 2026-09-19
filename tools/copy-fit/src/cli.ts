import process from 'node:process';

import { TEMPLATES } from '@trellis/task-engine';

import { copyOverBudget } from './index.js';

const faults = copyOverBudget();

console.log(`Measured ${String(TEMPLATES.length)} templates against the card.`);

if (faults.length > 0) {
  console.error('Template copy that does not fit the card at its widest:\n');
  for (const fault of faults) console.error(`  ${fault}`);
  console.error(
    '\nShorten the fixed text, or change the budget it is measured against in ' +
      'tools/copy-fit/src/index.ts, where a slot the templates have started filling needs ' +
      'a budget of its own.',
  );
  process.exitCode = 1;
}
