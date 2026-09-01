import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

import { viewsThatBypassRowLevelSecurity } from './reachable-through-a-view.js';

/**
 * Proof that the sweep bites.
 *
 * `probes.ts` puts it to the real migrations and finds nothing, which is the
 * answer it should give now `0048_a_view_obeys_the_policies_under_it.sql` has
 * landed, and is also exactly the answer an instrument that measured nothing at
 * all would give. This is the other half: a schema built to hold each shape the
 * sweep has to tell apart, so it is shown finding the leak and shown leaving
 * alone the four views that are not one.
 *
 * It is deliberately not the real migrations. The questions here are whether a
 * view over a view is followed to the table under both, whether a privilege held
 * through role membership counts, and whether a view over an unguarded table is
 * left alone. None of those is a claim about Trellis's own tables, and asking
 * them of those tables would mean editing them to be wrong.
 */

/**
 * A schema holding one real leak and four views that are not one.
 *
 * `tasks` is guarded and `crops` is not, which is the pair the sweep tells
 * apart. `leaking_view` is the shape `task_view` had. `invoker_view` is the
 * shape it has now. `unguarded_view` runs as its owner over a table that
 * withholds nothing, so there is no row it could hand out that a reader could
 * not read anyway. `private_view` runs as its owner over the guarded table and
 * no client role can reach it at all. And `stacked_view` is the hazard a
 * one-step reading would miss: it names only another view, so nothing about it
 * mentions the guarded table underneath.
 */
const SCHEMA = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE reader NOLOGIN;
  GRANT reader TO authenticated;

  CREATE TABLE tasks (id uuid PRIMARY KEY, owner uuid NOT NULL);
  CREATE TABLE crops (id uuid PRIMARY KEY);
  ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

  CREATE VIEW leaking_view AS SELECT * FROM tasks;
  CREATE VIEW invoker_view WITH (security_invoker = true) AS SELECT * FROM tasks;
  CREATE VIEW unguarded_view AS SELECT * FROM crops;
  CREATE VIEW private_view AS SELECT * FROM tasks;
  CREATE VIEW stacked_view AS SELECT * FROM leaking_view;

  GRANT SELECT ON leaking_view, invoker_view, unguarded_view TO anon, authenticated;
  -- Held through membership rather than by name, which only has_table_privilege
  -- answers correctly.
  GRANT SELECT ON stacked_view TO reader;
`;

/** Builds the wrong schema in an in-process PostgreSQL. */
async function wrongSchema(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SCHEMA);
  return db;
}

describe('viewsThatBypassRowLevelSecurity', () => {
  it('finds a view that runs as its owner over a guarded table', async () => {
    const db = await wrongSchema();
    try {
      const found = await viewsThatBypassRowLevelSecurity(db);
      const leak = found.find((entry) => entry.view === 'leaking_view');
      expect(leak).toEqual({
        view: 'leaking_view',
        reachableBy: ['anon', 'authenticated'],
        guardedTables: ['tasks'],
      });
    } finally {
      await db.close();
    }
  });

  it('follows a view over a view down to the guarded table under both', async () => {
    const db = await wrongSchema();
    try {
      const found = await viewsThatBypassRowLevelSecurity(db);
      // Reached only through role membership, and it names no table itself.
      expect(found.find((entry) => entry.view === 'stacked_view')).toEqual({
        view: 'stacked_view',
        reachableBy: ['authenticated'],
        guardedTables: ['tasks'],
      });
    } finally {
      await db.close();
    }
  });

  it('leaves alone a view that runs as whoever queried it', async () => {
    const db = await wrongSchema();
    try {
      const found = await viewsThatBypassRowLevelSecurity(db);
      expect(found.map((entry) => entry.view)).not.toContain('invoker_view');
    } finally {
      await db.close();
    }
  });

  it('leaves alone a view over a table that withholds nothing', async () => {
    const db = await wrongSchema();
    try {
      const found = await viewsThatBypassRowLevelSecurity(db);
      expect(found.map((entry) => entry.view)).not.toContain('unguarded_view');
    } finally {
      await db.close();
    }
  });

  it('leaves alone a view no client role can reach', async () => {
    const db = await wrongSchema();
    try {
      const found = await viewsThatBypassRowLevelSecurity(db);
      expect(found.map((entry) => entry.view)).not.toContain('private_view');
    } finally {
      await db.close();
    }
  });

  it('finds every leak and nothing else', async () => {
    const db = await wrongSchema();
    try {
      const found = await viewsThatBypassRowLevelSecurity(db);
      expect(found.map((entry) => entry.view)).toEqual(['leaking_view', 'stacked_view']);
    } finally {
      await db.close();
    }
  });
});
