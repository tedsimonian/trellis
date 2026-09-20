import process from 'node:process';

import { REPO_ROOT } from '@trellis/config';

import { readImports } from './index.js';

const reading = readImports(REPO_ROOT);

console.log(
  `Read every import in ${String(reading.files)} source files under apps/ and packages/.`,
);

console.log(`Held ${String(reading.features.length)} features in apps/app/src to one-way imports.`);

console.log(
  `Held the ${String(reading.shell.length)} files at the apps/app/src root to composing the rest.`,
);

if (reading.features.length === 0) {
  console.error(
    '\nNo feature directory was found under apps/app/src, so the shape rules checked nothing. ' +
      'If the app moved, teach APP in tools/cycles/src/index.ts where it went.',
  );
  process.exitCode = 1;
}

if (reading.shell.length === 0) {
  console.error(
    '\nNo file sits at the apps/app/src root, so the rule that nothing may import one checked ' +
      'nothing. If the app moved, teach APP in tools/cycles/src/index.ts where it went.',
  );
  process.exitCode = 1;
}

if (reading.missing.length > 0) {
  console.error('\nNamed directories that hold no source file under apps/app/src:\n');
  for (const name of reading.missing) console.error(`  ${name}`);
  console.error(
    '\nSHARED and COMPOSES in tools/cycles/src/index.ts name these by hand, so a rename ' +
      'leaves a name behind that matches nothing and a rule that checks nothing. Follow the ' +
      'rename there.',
  );
  process.exitCode = 1;
}

if (reading.unresolved.length > 0) {
  console.error('\nImports this check could not follow, so nothing behind them was read:\n');
  for (const wrong of reading.unresolved) {
    console.error(`  ${wrong.file} imports ${wrong.specifier}`);
  }
  console.error(
    '\nAn import it cannot follow is an edge it cannot see, so it fails here rather than ' +
      'reporting a clean graph. Teach the resolver in tools/cycles/src/index.ts about it.',
  );
  process.exitCode = 1;
}

if (reading.cycles.length > 0) {
  console.error('\nImport cycles:\n');
  for (const cycle of reading.cycles) console.error(`  ${cycle.join('\n    -> ')}`);
  console.error(
    '\nBreak each one by moving what both ends share into a file that imports neither. A ' +
      'type-only import counts: it is a cycle the day someone inlines the type.',
  );
  process.exitCode = 1;
}

if (reading.reaching.length > 0) {
  console.error('\nShared directories reaching into a feature:\n');
  for (const reach of reading.reaching) console.error(`  ${reach.file}\n    -> ${reach.to}`);
  console.error(
    '\nA shared directory holds what the features read, so it reads none of them back. SHARED ' +
      'in tools/cycles/src/index.ts names them. Move what needs a feature into that feature, or ' +
      'take the value as an argument.',
  );
  process.exitCode = 1;
}

if (reading.intoShell.length > 0) {
  console.error('\nDirectories importing a file at the apps/app/src root:\n');
  for (const reach of reading.intoShell) console.error(`  ${reach.file}\n    -> ${reach.to}`);
  console.error(
    '\nA file at the root composes the directories and is read by none of them, which is what ' +
      'makes the root the shell rather than a directory with no name. A file more than one ' +
      'directory reads belongs in a shared directory; the README says which those are.',
  );
  process.exitCode = 1;
}

if (reading.bothWays.length > 0) {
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
  process.exitCode = 1;
}
