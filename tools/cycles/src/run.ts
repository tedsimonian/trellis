import { REPO_ROOT } from '@trellis/config';

import { readImports } from './index.js';

type Reading = ReturnType<typeof readImports>;

const SUCCESS = 0;
const FAILURE = 1;

function reportNoShell(reading: Reading): number {
  if (reading.shell.length > 0) return SUCCESS;
  console.error(
    '\nNo file sits at the apps/app/src root, so the rule that nothing may import one checked ' +
      'nothing. If the app moved, teach APP in tools/cycles/src/index.ts where it went.',
  );
  return FAILURE;
}

function reportMissing(reading: Reading): number {
  if (reading.missing.length === 0) return SUCCESS;
  console.error('\nNamed directories that hold no source file under apps/app/src:\n');
  for (const name of reading.missing) console.error(`  ${name}`);
  console.error(
    '\nLAYER_ORDER in tools/cycles/src/index.ts names these by hand, so a rename leaves a ' +
      'name behind that matches nothing and a rung that checks nothing. Follow the rename ' +
      'there. If the app moved, teach APP there where it went.',
  );
  return FAILURE;
}

function reportUnplaced(reading: Reading): number {
  if (reading.unplaced.length === 0) return SUCCESS;
  console.error('\nDirectories under apps/app/src that the layer order does not name:\n');
  for (const name of reading.unplaced) console.error(`  ${name}`);
  console.error(
    '\nGive each one a rung in LAYER_ORDER in tools/cycles/src/index.ts: the lowest rung ' +
      'above every directory it imports.',
  );
  return FAILURE;
}

function reportUnresolved(reading: Reading): number {
  if (reading.unresolved.length === 0) return SUCCESS;
  console.error('\nImports this check could not follow, so nothing behind them was read:\n');
  for (const wrong of reading.unresolved) {
    console.error(`  ${wrong.file} imports ${wrong.specifier}`);
  }
  console.error(
    '\nAn import it cannot follow is an edge it cannot see, so it fails here rather than ' +
      'reporting a clean graph. Teach the resolver in tools/cycles/src/index.ts about it.',
  );
  return FAILURE;
}

function reportCycles(reading: Reading): number {
  if (reading.cycles.length === 0) return SUCCESS;
  console.error('\nImport cycles:\n');
  for (const cycle of reading.cycles) console.error(`  ${cycle.join('\n    -> ')}`);
  console.error(
    '\nBreak each one by moving what both ends share into a file that imports neither. A ' +
      'type-only import counts: it is a cycle the day someone inlines the type.',
  );
  return FAILURE;
}

function reportAgainstTheOrder(reading: Reading): number {
  if (reading.againstTheOrder.length === 0) return SUCCESS;
  console.error('\nImports that do not go down the layer order:\n');
  for (const reach of reading.againstTheOrder) {
    console.error(`  ${reach.file}\n    -> ${reach.to}`);
  }
  console.error(
    '\nLAYER_ORDER in tools/cycles/src/index.ts puts the directories of apps/app/src on rungs, ' +
      'lowest first. A directory imports only from rungs below its own, so two directories on ' +
      'one rung never import each other. Move what both need down to a lower rung, or pass ' +
      'the value in.',
  );
  return FAILURE;
}

function reportIntoShell(reading: Reading): number {
  if (reading.intoShell.length === 0) return SUCCESS;
  console.error('\nDirectories importing a file at the apps/app/src root:\n');
  for (const reach of reading.intoShell) console.error(`  ${reach.file}\n    -> ${reach.to}`);
  console.error(
    '\nA file at the root composes the directories and is read by none of them, which is what ' +
      'makes the root the shell rather than a directory with no name. A file more than one ' +
      'directory reads belongs on a rung below them all, in LAYER_ORDER in ' +
      'tools/cycles/src/index.ts.',
  );
  return FAILURE;
}

function reportCoverage(reading: Reading): void {
  console.log(
    `Read every import in ${String(reading.files)} source files under apps/ and packages/.`,
  );
  console.log(
    `Held ${String(reading.directories)} directories in apps/app/src to the layer order.`,
  );
  console.log(
    `Held the ${String(reading.shell.length)} files at the apps/app/src root to composing the rest.`,
  );
}

export function run(): Promise<number> {
  const reading = readImports(REPO_ROOT);
  reportCoverage(reading);

  const exitCodes = [
    reportNoShell(reading),
    reportMissing(reading),
    reportUnplaced(reading),
    reportUnresolved(reading),
    reportCycles(reading),
    reportAgainstTheOrder(reading),
    reportIntoShell(reading),
  ];
  return Promise.resolve(Math.max(...exitCodes));
}
