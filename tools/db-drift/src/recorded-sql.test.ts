import { describe, expect, it } from 'vitest';

import { compareOneRecording, findRewrittenMigrations, readRecordedSql } from './recorded-sql.js';

import type { MigrationSource } from './migrations.js';

/** One migration file, as it stands now. */
const FILE: MigrationSource = {
  version: '0001',
  file: '0001_enums.sql',
  sql: "-- the catalogue\ncreate type a as enum ('one');\ncreate type b as enum ('two');\n",
};

describe('compareOneRecording', () => {
  it('answers null when the file and the recording are the same SQL', () => {
    expect(
      compareOneRecording(FILE, {
        version: '0001',
        statements: ["create type a as enum ('one')", "create type b as enum ('two')"],
      }),
    ).toBeNull();
  });

  it('ignores a comment and a reflow, because neither changes a schema', () => {
    expect(
      compareOneRecording(FILE, {
        version: '0001',
        statements: [
          "-- a different sentence\ncreate type a\n  as enum ('one')",
          "create type b as enum ('two')",
        ],
      }),
    ).toBeNull();
  });

  it('names what the file holds now that the project never ran', () => {
    // This is `0001_enums.sql` on the development project on 22 August 2026: the
    // file grew eight CREATE TYPE statements after the project recorded it.
    const difference = compareOneRecording(FILE, {
      version: '0001',
      statements: ["create type a as enum ('one')"],
    });
    expect(difference?.file).toBe('0001_enums.sql');
    expect(difference?.neverRan).toEqual(["create type b as enum ('two')"]);
    expect(difference?.noLongerInTheFile).toEqual([]);
  });

  it('names what the project ran that the file no longer holds', () => {
    const difference = compareOneRecording(FILE, {
      version: '0001',
      statements: [
        "create type a as enum ('one')",
        "create type b as enum ('two')",
        "create type c as enum ('three')",
      ],
    });
    expect(difference?.noLongerInTheFile).toEqual(["create type c as enum ('three')"]);
  });
});

describe('findRewrittenMigrations', () => {
  it('finds nothing where every applied migration is still its own file', () => {
    expect(
      findRewrittenMigrations(
        [FILE],
        [
          {
            version: '0001',
            statements: ["create type a as enum ('one')", "create type b as enum ('two')"],
          },
        ],
      ),
    ).toEqual([]);
  });

  it('passes over a version the repository no longer holds, which the ledger already reports', () => {
    expect(
      findRewrittenMigrations([FILE], [{ version: '0099', statements: ['create table gone ()'] }]),
    ).toEqual([]);
  });

  it('reports one entry per rewritten migration, in version order', () => {
    const second: MigrationSource = {
      version: '0002',
      file: '0002_two.sql',
      sql: 'create table b ();',
    };
    const rewritten = findRewrittenMigrations(
      [FILE, second],
      [
        { version: '0001', statements: [] },
        { version: '0002', statements: ['create table b ()'] },
      ],
    );
    expect(rewritten.map((migration) => migration.file)).toEqual(['0001_enums.sql']);
  });
});

describe('readRecordedSql', () => {
  it('reads what a project recorded, and refuses a shape it does not know', async () => {
    await expect(
      readRecordedSql(() => Promise.resolve([{ version: '0001', statements: ['select 1'] }])),
    ).resolves.toEqual([{ version: '0001', statements: ['select 1'] }]);
    await expect(readRecordedSql(() => Promise.resolve([{ version: 1 }]))).rejects.toThrow();
  });
});
