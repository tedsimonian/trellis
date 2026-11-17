import { REPO_ROOT } from '@trellis/config';

import { readImports } from './index.js';

type Reading = ReturnType<typeof readImports>;

const SUCCESS = 0;
const FAILURE = 1;

function reportNoFeatures(reading: Reading): number {
  if (reading.features.length > 0) return SUCCESS;
  console.error(
    '\nNo feature directory was found under apps/app/src, so the shape rules checked nothing. ' +
      'If the app moved, teach APP in tools/cycles/src/index.ts where it went.',
  );
  return FAILURE;
}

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
    '\nSHARED and COMPOSES in tools/cycles/src/index.ts name these by hand, so a rename ' +
      'leaves a name behind that matches nothing and a rule that checks nothing. Follow the ' +
      'rename there.',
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

function reportReaching(reading: Reading): number {
  if (reading.reaching.length === 0) return SUCCESS;
  console.error('\nShared directories reaching into a feature:\n');
  for (const reach of reading.reaching) console.error(`  ${reach.file}\n    -> ${reach.to}`);
  console.error(
    '\nA shared directory holds what the features read, so it reads none of them back. SHARED ' +
      'in tools/cycles/src/index.ts names them. Move what needs a feature into that feature, or ' +
      'take the value as an argument.',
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
      'directory reads belongs in a shared directory, which SHARED in tools/cycles/src/index.ts names.',
  );
  return FAILURE;
}

function reportBothWays(reading: Reading): number {
  if (reading.bothWays.length === 0) return SUCCESS;
  console.error('\nDirectories importing each other both ways:\n');
  for (const pair of reading.bothWays) {
    console.error(`  ${pair.one} <-> ${pair.other}`);
    for (const reach of pair.reaches) console.error(`    ${reach.file}\n      -> ${reach.to}`);
  }
  console.error(
    '\nOne directory may read another; both reading each other means neither can be read ' +
      'alone. Pick the direction that survives and remove the other, by moving what both ' +
      'share into apps/app/src/model or by passing the value in.',
  );
  return FAILURE;
}

function reportCoverage(reading: Reading): void {
  console.log(
    `Read every import in ${String(reading.files)} source files under apps/ and packages/.`,
  );
  console.log(
    `Held ${String(reading.directories)} directories in apps/app/src to one-way imports.`,
  );
  console.log(
    `Held the ${String(reading.shell.length)} files at the apps/app/src root to composing the rest.`,
  );
}

export function run(): Promise<number> {
  const reading = readImports(REPO_ROOT);
  reportCoverage(reading);

  const exitCodes = [
    reportNoFeatures(reading),
    reportNoShell(reading),
    reportMissing(reading),
    reportUnresolved(reading),
    reportCycles(reading),
    reportReaching(reading),
    reportIntoShell(reading),
    reportBothWays(reading),
  ];
  return Promise.resolve(Math.max(...exitCodes));
}
