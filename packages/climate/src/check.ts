import process from 'node:process';

import { editedClimateCells } from './store.js';

const { checked, edited } = await editedClimateCells();

if (edited.length === 0) {
  console.log(`${String(checked)} climate cells match the hash written when they were derived.`);
} else {
  console.error('Climate cells were edited after they were derived:\n');
  for (const file of edited) console.error(`  data/climate/${file}`);
  console.error(
    '\nRerun `pnpm climate:derive` over each cell with the --timezone, --today, --zone and ' +
      '--zone-source it was derived with, which its own source_note, computed_at and zone_source ' +
      'record, then commit the result. A cell is counted from the archive, never typed in by hand.',
  );
  process.exitCode = 1;
}
