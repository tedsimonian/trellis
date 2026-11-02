import type { GeneratedArtefact } from '@trellis/artefacts';

const DATABASE_TYPES_PATH = 'packages/db/src/generated/database.types.ts';

const HEADER = [
  '// GENERATED FILE. DO NOT EDIT. Regenerate with: pnpm db:types',
  '// Source of truth: the public schema of the hosted Supabase project, read by `supabase gen types`.',
  '',
  '',
].join('\n');

export function databaseTypesArtefact(generated: string): GeneratedArtefact {
  return { path: DATABASE_TYPES_PATH, contents: HEADER + generated };
}
