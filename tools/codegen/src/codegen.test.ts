import { driftedArtefacts } from '@trellis/artefacts';
import { ENUM_SOURCE_DIR } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { loadEnumSources } from './enum-source.js';
import { generateAll } from './generate.js';
import { modeFrom } from './run.js';

describe('the enum codegen', () => {
  it('produces exactly the four artefacts committed to the repository', async () => {
    const artefacts = await generateAll(await loadEnumSources(ENUM_SOURCE_DIR));

    expect(artefacts.map((artefact) => artefact.path)).toStrictEqual([
      'packages/domain/src/generated/enums.ts',
      'supabase/migrations/0001_enums.sql',
      'packages/domain/src/generated/enum-json-schema.ts',
      'apps/curator/src/generated/enum-options.ts',
    ]);
  });

  it('reports no drift, which is what makes the generated files trustworthy', async () => {
    const artefacts = await generateAll(await loadEnumSources(ENUM_SOURCE_DIR));

    expect(await driftedArtefacts(artefacts)).toStrictEqual([]);
  });

  it('reports drift when a generated file no longer matches the catalogue', async () => {
    const artefacts = await generateAll(await loadEnumSources(ENUM_SOURCE_DIR));
    const tampered = artefacts.map((artefact) => ({
      ...artefact,
      contents: `${artefact.contents}\n// a hand edit\n`,
    }));

    expect(await driftedArtefacts(tampered)).toHaveLength(artefacts.length);
  });

  it('puts a do-not-edit banner on every artefact, naming the extension procedure', async () => {
    for (const artefact of await generateAll(await loadEnumSources(ENUM_SOURCE_DIR))) {
      expect(artefact.contents).toContain('GENERATED FILE. DO NOT EDIT.');
      expect(artefact.contents).toContain('docs/enum-extension.md');
    }
  });

  it('emits a Postgres type only for a vocabulary that reaches a column', async () => {
    const sources = await loadEnumSources(ENUM_SOURCE_DIR);
    const sql = (await generateAll(sources)).find((artefact) => artefact.path.endsWith('.sql'));

    expect(sql).toBeDefined();
    for (const source of sources) {
      const declared = sql?.contents.includes(
        `CREATE TYPE ${source.postgres_type ?? '~none~'} AS ENUM`,
      );
      expect(declared).toBe(source.postgres_type !== null);
    }
  });
});

describe('the command line', () => {
  it('generates when no mode is given, because that is what editing an enumeration wants', () => {
    expect(modeFrom(['node', 'cli.ts'])).toBe('generate');
  });

  it('accepts the two modes it knows', () => {
    expect(modeFrom(['node', 'cli.ts', 'generate'])).toBe('generate');
    expect(modeFrom(['node', 'cli.ts', 'check'])).toBe('check');
  });

  it('refuses a word it does not know rather than guessing at one', () => {
    expect(modeFrom(['node', 'cli.ts', 'chek'])).toBeNull();
  });
});
