import { runCommandLine } from '@trellis/config';

import { WALK_PLANS } from './plans.js';
import { walkAndTell } from './report.js';

const SUCCESS = 0;
const FAILURE = 1;

/** Runs the walks named on the command line, or every walk when none is named. */
function runWalks(named: readonly string[]): number {
  const unknown = named.filter((name) => !WALK_PLANS.some((plan) => plan.name === name));
  if (unknown.length > 0) {
    const known = WALK_PLANS.map((plan) => plan.name).join(', ');
    console.error(`No walk is named ${unknown.join(', ')}. The walks are ${known}.`);
    return FAILURE;
  }
  const chosen = WALK_PLANS.filter((plan) => named.length === 0 || named.includes(plan.name));
  const surprises = chosen.flatMap(walkAndTell);
  for (const surprise of surprises) console.error(`\n${surprise}`);
  if (surprises.length > 0) return FAILURE;
  console.log('\nEvery walk found its known gaps and nothing else.');
  return SUCCESS;
}

await runCommandLine(([, , ...named]) => Promise.resolve(runWalks(named)));
