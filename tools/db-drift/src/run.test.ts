import { describe, expect, it } from 'vitest';

import { schemaIsBehind } from './report.js';
import { chooseEnvironments, readSchemaAnswer, refuseInContinuousIntegration } from './run.js';

import type { SchemaShape } from '@trellis/db';

import type { AskHosted } from './hosted-sql.js';
import type { MigrationSource } from './migrations.js';

/** The password no reason a run prints may carry, standing in for the real one. */
const PASSWORD = 'not-the-real-password';

/** One migration file, as the repository holds it now. */
const REPOSITORY: readonly MigrationSource[] = [
  {
    version: '0001',
    file: '0001_enums.sql',
    sql: "create type late_sowing_habit as enum ('none')",
  },
];

/** One fact the migrations state, so a project holding nothing has a real gap. */
const STATED: SchemaShape = [
  { aspect: 'enum label', facts: ['enum late_sowing_habit holds none'] },
];

/**
 * The schema a hosted Supabase project keeps its record of applied SQL in.
 *
 * The platform's own name rather than anything this repository chose, which is
 * what makes it the thing a stand-in project recognises: one question goes to
 * that schema and every other goes to the system catalogues.
 */
const RECORD_SCHEMA = 'supabase_migrations';

/**
 * A project that answers about its schema and refuses to say what it ran.
 *
 * @param refusal - What the refusal says.
 * @returns Something that runs one statement against it.
 */
function projectRefusingItsRecord(refusal: string): AskHosted {
  return (statement) =>
    statement.includes(RECORD_SCHEMA) ? Promise.reject(new Error(refusal)) : Promise.resolve([]);
}

/**
 * A project that answers both questions, holding nothing and recording one run.
 *
 * @param statements - The SQL it recorded running as migration 0001.
 * @returns Something that runs one statement against it.
 */
function projectRecording(statements: readonly string[]): AskHosted {
  return (statement) =>
    Promise.resolve(statement.includes(RECORD_SCHEMA) ? [{ version: '0001', statements }] : []);
}

describe('readSchemaAnswer', () => {
  it('keeps a measured gap when the record that would explain it cannot be read', async () => {
    const answer = await readSchemaAnswer(
      projectRefusingItsRecord(`permission denied for schema ${RECORD_SCHEMA} (${PASSWORD})`),
      STATED,
      REPOSITORY,
      PASSWORD,
    );
    if (answer.kind !== 'compared') throw new Error(`the schema was compared, not ${answer.kind}`);
    // The gap was measured before the second read failed, so it stands, and the
    // run still fails on it.
    expect(schemaIsBehind(answer)).toBe(true);
    expect(answer.comparison.behind).toEqual([
      { aspect: 'enum label', lacking: ['enum late_sowing_habit holds none'] },
    ]);
    if (answer.rewritten.kind !== 'could-not-be-read') throw new Error('the record was refused');
    expect(answer.rewritten.reason).toContain('permission denied');
    expect(answer.rewritten.reason).not.toContain(PASSWORD);
  });

  it('reads the record beside the gap where the project answers both', async () => {
    const answer = await readSchemaAnswer(
      projectRecording(["create type gone as enum ('a')"]),
      STATED,
      REPOSITORY,
      PASSWORD,
    );
    if (answer.kind !== 'compared') throw new Error(`the schema was compared, not ${answer.kind}`);
    expect(schemaIsBehind(answer)).toBe(true);
    expect(answer.rewritten).toEqual({
      kind: 'read',
      migrations: [
        {
          file: '0001_enums.sql',
          neverRan: ["create type late_sowing_habit as enum ('none')"],
          noLongerInTheFile: ["create type gone as enum ('a')"],
        },
      ],
    });
  });
});

/**
 * An argument vector as `process.argv` gives it, with the runtime and the
 * script in front of the flags.
 *
 * @param flags - The flags a person typed.
 * @returns The whole vector.
 */
function argv(...flags: readonly string[]): readonly string[] {
  return ['node', 'cli.ts', ...flags];
}

describe('chooseEnvironments', () => {
  it('sweeps both environment files when nothing is named', () => {
    expect(chooseEnvironments(argv())).toEqual(['development', 'production']);
  });

  it('asks the one named, and only that one', () => {
    expect(chooseEnvironments(argv('--environment', 'production'))).toEqual(['production']);
  });

  it('refuses an environment that is not one, rather than quietly asking both', () => {
    expect(() => chooseEnvironments(argv('--environment', 'staging'))).toThrow(
      /--environment must be development or production/,
    );
  });
});

describe('refuseInContinuousIntegration', () => {
  it('lets a machine with no CI in its environment through', () => {
    expect(() => {
      refuseInContinuousIntegration({});
    }).not.toThrow();
  });

  it("refuses a runner, because the command's whole input is a database password", () => {
    expect(() => {
      refuseInContinuousIntegration({ CI: 'true' });
    }).toThrow(/does not run in continuous integration/);
  });

  it('lets the values that do not mean a runner through', () => {
    for (const value of ['', 'false', '0']) {
      expect(() => {
        refuseInContinuousIntegration({ CI: value });
      }).not.toThrow();
    }
  });
});
