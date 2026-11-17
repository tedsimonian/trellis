import { generatedBanner, type GeneratedArtefact } from '@trellis/artefacts';

const DATABASE_TYPES_PATH = 'packages/db/src/generated/database.types.ts';

const HEADER = `${generatedBanner('//', 'pnpm db:types')}\n\n`;

export function databaseTypesArtefact(generated: string): GeneratedArtefact {
  return { path: DATABASE_TYPES_PATH, contents: HEADER + generated };
}
