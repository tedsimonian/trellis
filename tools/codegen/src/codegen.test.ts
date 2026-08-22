import { driftedArtefacts } from '@trellis/artefacts';
import { ENUM_SOURCE_DIR } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { loadEnumSources } from './enum-source.js';
import { generateAll } from './generate.js';
import { SHIPPED_ENUMS } from './generated/shipped-enums.js';
import { nextMigrationIdIn } from './migrations.js';

/**
 * What the repository itself is generated with: the committed ledger, and a
 * migration number no run will use, because a run that agrees with the ledger
 * writes no migration at all.
 */
const CONTEXT = { shipped: SHIPPED_ENUMS, nextMigrationId: nextMigrationIdIn([]) };

describe('the enum codegen', () => {
  it('produces exactly the five artefacts committed to the repository', async () => {
    const artefacts = await generateAll(await loadEnumSources(ENUM_SOURCE_DIR), CONTEXT);

    expect(artefacts.map((artefact) => artefact.path)).toStrictEqual([
      'packages/domain/src/generated/enums.ts',
      'supabase/migrations/0001_enums.sql',
      'packages/domain/src/generated/enum-json-schema.ts',
      'apps/curator/src/generated/enum-options.ts',
      'tools/codegen/src/generated/shipped-enums.ts',
    ]);
  });

  it('reports no drift, which is what makes the generated files trustworthy', async () => {
    const artefacts = await generateAll(await loadEnumSources(ENUM_SOURCE_DIR), CONTEXT);

    expect(await driftedArtefacts(artefacts)).toStrictEqual([]);
  });

  it('reports drift when a generated file no longer matches the catalogue', async () => {
    const artefacts = await generateAll(await loadEnumSources(ENUM_SOURCE_DIR), CONTEXT);
    const tampered = artefacts.map((artefact) => ({
      ...artefact,
      contents: `${artefact.contents}\n// a hand edit\n`,
    }));

    expect(await driftedArtefacts(tampered)).toHaveLength(artefacts.length);
  });

  it('puts a do-not-edit banner on every artefact, naming the extension procedure', async () => {
    for (const artefact of await generateAll(await loadEnumSources(ENUM_SOURCE_DIR), CONTEXT)) {
      expect(artefact.contents).toContain('GENERATED FILE. DO NOT EDIT.');
      expect(artefact.contents).toContain('docs/enum-extension.md');
    }
  });

  it('emits a Postgres type only for a vocabulary that reaches a column', async () => {
    const sources = await loadEnumSources(ENUM_SOURCE_DIR);
    const sql = (await generateAll(sources, CONTEXT)).find((artefact) =>
      artefact.path.endsWith('.sql'),
    );

    expect(sql).toBeDefined();
    for (const source of sources) {
      const declared = sql?.contents.includes(
        `CREATE TYPE ${source.postgres_type ?? '~none~'} AS ENUM`,
      );
      expect(declared).toBe(source.postgres_type !== null);
    }
  });
});
