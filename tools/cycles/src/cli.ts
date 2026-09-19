import process from 'node:process';

import { REPO_ROOT } from '@trellis/config';

import { readImports } from './index.js';

const reading = readImports(REPO_ROOT);

console.log(
  `Read every import in ${String(reading.files)} source files under apps/ and packages/.`,
);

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
