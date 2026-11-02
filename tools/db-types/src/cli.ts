import { formatArtefact, writeArtefact } from '@trellis/artefacts';
import { runCommandLine } from '@trellis/config';

import { databaseTypesArtefact } from './artefact.js';
import { generateDatabaseTypes } from './generate.js';

await runCommandLine(async () => {
  const artefact = await formatArtefact(databaseTypesArtefact(await generateDatabaseTypes()));
  await writeArtefact(artefact);
  console.log(`wrote ${artefact.path}`);
  return 0;
});
