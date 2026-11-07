import { formatArtefact, writeArtefact } from '@trellis/artefacts';

import { databaseTypesArtefact } from './artefact.js';
import { generateDatabaseTypes } from './generate.js';

const SUCCESS = 0;

export async function run(): Promise<number> {
  const artefact = await formatArtefact(databaseTypesArtefact(await generateDatabaseTypes()));
  await writeArtefact(artefact);
  console.log(`wrote ${artefact.path}`);
  return SUCCESS;
}
