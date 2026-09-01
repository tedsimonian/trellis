import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

import { whatIsReachableThroughAView } from './reachable-through-a-view.js';

/**
 * Proof that the sweep bites.
 *
 * `probes.ts` puts it to the real migrations and finds nothing, which is the
 * answer it should give now `0048_a_view_obeys_the_policies_under_it.sql` has
 * landed, and is also exactly the answer an instrument that measured nothing at
 * all would give. This is the other half: a schema built to hold each shape the
 * sweep has to tell apart, so it is shown finding each kind of leak, shown
 * refusing to certify what it cannot judge, and shown leaving alone the views
 * that are neither.
 *
 * It is deliberately not the real migrations. The questions here are whether a
 * view over a view is followed to the table under both, whether a privilege held
 * through role membership counts, whether each of the two arms of "the client
 * could not have read this table for itself" is measured on its own, and whether
 * a view reading something the walk cannot model fails rather than passing. None
 * of those is a claim about Trellis's own tables, and asking them of those
 * tables would mean editing them to be wrong.
 */

/**
 * A schema holding one of each shape the sweep has to tell apart.
 *
 * The four tables in `public` are the four states a table can be in as far as
 * one client role is concerned. `tasks` is granted and guarded, which is what
 * `task_view` really read. `crops` is granted and unguarded, so nothing about it
 * is withheld. `stage_events` is guarded by nothing and granted to nobody, which
 * is the state eight tables in `public` are in today and the arm a reading of
 * `relrowsecurity` alone would call safe. `sealed` is both at once.
 *
 * `leaking_view` is the shape `task_view` had and `invoker_view` is the shape it
 * has now. `unguarded_view` runs as its owner over a table the client can
 * already read for itself, so there is no row it could hand out that a reader
 * could not read anyway. `private_view` runs as its owner over the guarded table
 * and no client role can reach it at all. `stacked_view` is the hazard a
 * one-step reading would miss: it names only another view, so nothing about it
 * mentions the guarded table underneath.
 *
 * The rest are the two ways a relation can be one the walk does not model, and
 * they are here as a pair because the refusal is one rule rather than one per
 * shape. `vault` stands in for a schema the sweep does not read, which on a
 * Supabase project is `auth`, and `counter` is a sequence, which is a relation
 * `has_table_privilege` would answer for and `relrowsecurity` never means
 * anything about. `outside_view` and `sequence_view` read one each and must be
 * refused; `stacked_outside_view` reaches one through another view, so the
 * refusal has to carry down the same walk a leak does. The invoker-rights pair
 * read the same relations with the rights of whoever queried them, so whatever
 * withholds those still applies and there is nothing to refuse, and
 * `outside_private_view` hands nothing to anybody.
 */
const SCHEMA = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE reader NOLOGIN;
  GRANT reader TO authenticated;

  CREATE TABLE tasks (id uuid PRIMARY KEY, owner uuid NOT NULL);
  CREATE TABLE crops (id uuid PRIMARY KEY);
  CREATE TABLE stage_events (id uuid PRIMARY KEY);
  CREATE TABLE sealed (id uuid PRIMARY KEY);
  ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
  ALTER TABLE sealed ENABLE ROW LEVEL SECURITY;
  GRANT SELECT ON tasks, crops TO anon, authenticated;

  CREATE SCHEMA vault;
  CREATE TABLE vault.secrets (id uuid PRIMARY KEY);
  CREATE SEQUENCE counter;

  CREATE VIEW leaking_view AS SELECT * FROM tasks;
  CREATE VIEW invoker_view WITH (security_invoker = true) AS SELECT * FROM tasks;
  CREATE VIEW unguarded_view AS SELECT * FROM crops;
  CREATE VIEW private_view AS SELECT * FROM tasks;
  CREATE VIEW stacked_view AS SELECT * FROM leaking_view;
  CREATE VIEW ungranted_view AS SELECT * FROM stage_events;
  CREATE VIEW sealed_view AS SELECT * FROM sealed;

  CREATE VIEW outside_view AS SELECT * FROM vault.secrets;
  CREATE VIEW stacked_outside_view AS SELECT * FROM outside_view;
  CREATE VIEW outside_invoker_view WITH (security_invoker = true) AS SELECT * FROM vault.secrets;
  CREATE VIEW outside_private_view AS SELECT * FROM vault.secrets;

  CREATE VIEW sequence_view AS SELECT last_value FROM counter;
  CREATE VIEW sequence_invoker_view WITH (security_invoker = true) AS SELECT last_value FROM counter;

  GRANT SELECT ON leaking_view, invoker_view, unguarded_view TO anon, authenticated;
  GRANT SELECT ON ungranted_view, sealed_view TO authenticated;
  GRANT SELECT ON outside_view, stacked_outside_view, outside_invoker_view TO authenticated;
  GRANT SELECT ON sequence_view, sequence_invoker_view TO authenticated;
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

describe('whatIsReachableThroughAView', () => {
  it('finds a view that runs as its owner over a guarded table', async () => {
    const db = await wrongSchema();
    try {
      const { leaks } = await whatIsReachableThroughAView(db);
      expect(leaks.find((entry) => entry.view === 'leaking_view')).toEqual({
        view: 'leaking_view',
        reaches: [
          { role: 'anon', withheld: [{ table: 'tasks', reasons: ['row level security'] }] },
          {
            role: 'authenticated',
            withheld: [{ table: 'tasks', reasons: ['row level security'] }],
          },
        ],
      });
    } finally {
      await db.close();
    }
  });

  it('finds a view that runs as its owner over a table the client may not select', async () => {
    const db = await wrongSchema();
    try {
      const { leaks } = await whatIsReachableThroughAView(db);
      // stage_events has row level security off, so the policy arm alone says
      // nothing about it and the missing grant is the whole of what withholds it.
      expect(leaks.find((entry) => entry.view === 'ungranted_view')).toEqual({
        view: 'ungranted_view',
        reaches: [
          {
            role: 'authenticated',
            withheld: [{ table: 'stage_events', reasons: ['no select privilege'] }],
          },
        ],
      });
    } finally {
      await db.close();
    }
  });

  it('names both arms where both withhold the same table', async () => {
    const db = await wrongSchema();
    try {
      const { leaks } = await whatIsReachableThroughAView(db);
      expect(leaks.find((entry) => entry.view === 'sealed_view')).toEqual({
        view: 'sealed_view',
        reaches: [
          {
            role: 'authenticated',
            withheld: [{ table: 'sealed', reasons: ['no select privilege', 'row level security'] }],
          },
        ],
      });
    } finally {
      await db.close();
    }
  });

  it('follows a view over a view down to the guarded table under both', async () => {
    const db = await wrongSchema();
    try {
      const { leaks } = await whatIsReachableThroughAView(db);
      // Reached only through role membership, and it names no table itself.
      expect(leaks.find((entry) => entry.view === 'stacked_view')).toEqual({
        view: 'stacked_view',
        reaches: [
          {
            role: 'authenticated',
            withheld: [{ table: 'tasks', reasons: ['row level security'] }],
          },
        ],
      });
    } finally {
      await db.close();
    }
  });

  it('leaves alone a view that runs as whoever queried it', async () => {
    const db = await wrongSchema();
    try {
      const { leaks } = await whatIsReachableThroughAView(db);
      expect(leaks.map((entry) => entry.view)).not.toContain('invoker_view');
    } finally {
      await db.close();
    }
  });

  it('leaves alone a view over a table the client can already read for itself', async () => {
    const db = await wrongSchema();
    try {
      const { leaks } = await whatIsReachableThroughAView(db);
      expect(leaks.map((entry) => entry.view)).not.toContain('unguarded_view');
    } finally {
      await db.close();
    }
  });

  it('leaves alone a view no client role can reach', async () => {
    const db = await wrongSchema();
    try {
      const { leaks } = await whatIsReachableThroughAView(db);
      expect(leaks.map((entry) => entry.view)).not.toContain('private_view');
    } finally {
      await db.close();
    }
  });

  it('finds every leak and nothing else', async () => {
    const db = await wrongSchema();
    try {
      const { leaks } = await whatIsReachableThroughAView(db);
      expect(leaks.map((entry) => entry.view)).toEqual([
        'leaking_view',
        'sealed_view',
        'stacked_view',
        'ungranted_view',
      ]);
    } finally {
      await db.close();
    }
  });

  it('refuses to certify a view that reads a schema it does not sweep', async () => {
    const db = await wrongSchema();
    try {
      const { unassessable } = await whatIsReachableThroughAView(db);
      expect(unassessable.find((entry) => entry.view === 'outside_view')).toEqual({
        view: 'outside_view',
        reachableBy: ['authenticated'],
        unmodelled: [
          {
            relation: 'vault.secrets',
            reason: 'it is in the vault schema, which this does not sweep',
          },
        ],
      });
    } finally {
      await db.close();
    }
  });

  it('refuses to certify a view that reads a relation kind it cannot model', async () => {
    const db = await wrongSchema();
    try {
      const { leaks, unassessable } = await whatIsReachableThroughAView(db);
      // A sequence is a relation has_table_privilege answers for and
      // relrowsecurity never means anything about, so neither arm of the leak
      // rule can speak for it and the honest answer is that nobody here knows.
      expect(unassessable.find((entry) => entry.view === 'sequence_view')).toEqual({
        view: 'sequence_view',
        reachableBy: ['authenticated'],
        unmodelled: [{ relation: 'public.counter', reason: 'it is a sequence' }],
      });
      expect(leaks.map((entry) => entry.view)).not.toContain('sequence_view');
    } finally {
      await db.close();
    }
  });

  it('carries the refusal down a view over a view', async () => {
    const db = await wrongSchema();
    try {
      const { leaks, unassessable } = await whatIsReachableThroughAView(db);
      // It names no relation at all itself, so a one-step reading would certify
      // it while the thing nobody can judge sits one level underneath.
      expect(unassessable.find((entry) => entry.view === 'stacked_outside_view')).toEqual({
        view: 'stacked_outside_view',
        reachableBy: ['authenticated'],
        unmodelled: [
          {
            relation: 'vault.secrets',
            reason: 'it is in the vault schema, which this does not sweep',
          },
        ],
      });
      expect(leaks.map((entry) => entry.view)).not.toContain('stacked_outside_view');
    } finally {
      await db.close();
    }
  });

  it('certifies a view reading what it cannot model with the rights of whoever queried it', async () => {
    const db = await wrongSchema();
    try {
      const { unassessable } = await whatIsReachableThroughAView(db);
      const refused = unassessable.map((entry) => entry.view);
      expect(refused).not.toContain('outside_invoker_view');
      expect(refused).not.toContain('sequence_invoker_view');
    } finally {
      await db.close();
    }
  });

  it('refuses only the views a client can reach, and nothing else', async () => {
    const db = await wrongSchema();
    try {
      const { unassessable } = await whatIsReachableThroughAView(db);
      expect(unassessable.map((entry) => entry.view)).toEqual([
        'outside_view',
        'sequence_view',
        'stacked_outside_view',
      ]);
    } finally {
      await db.close();
    }
  });

  it('reports how much of the schema it really judged', async () => {
    const db = await wrongSchema();
    try {
      const { views, judged } = await whatIsReachableThroughAView(db);
      // Every view is swept and only some are judged, so a caller reporting a
      // pass can say what the answer covers instead of claiming the schema. The
      // three the sweep refused are outside the count as surely as the five it
      // passed over, because a view it could not answer for was not judged.
      expect(views).toHaveLength(13);
      expect(judged).toEqual([
        'leaking_view',
        'sealed_view',
        'stacked_view',
        'ungranted_view',
        'unguarded_view',
      ]);
    } finally {
      await db.close();
    }
  });
});
