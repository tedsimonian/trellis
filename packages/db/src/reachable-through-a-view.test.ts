import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  reachedEveryView,
  runsWithInvokerRights,
  whatIsReachableThroughAView,
  type ViewSweep,
} from './reachable-through-a-view.js';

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
 * view over a view is followed to the table under both, whether a view over a
 * function is followed to the table under that, whether a privilege held through
 * role membership counts, whether each of the two arms of "the client could not
 * have read this table for itself" is measured on its own, and whether a view
 * depending on something the walk cannot model fails rather than passing. None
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
 * The unmodelled pair are the two ways a relation can be one the walk does not
 * model, and they are here together because the refusal is one rule rather than
 * one per shape of gap. `vault` stands in for a schema the sweep does not read,
 * which on a Supabase project is `auth`, and `counter` is a sequence, which is a
 * relation `has_table_privilege` would answer for and `relrowsecurity` never
 * means anything about. `outside_view` and `sequence_view` read one each and
 * must be refused; `stacked_outside_view` reaches one through another view, so
 * the refusal has to carry down the same walk a leak does. The invoker-rights
 * pair read the same relations with the rights of whoever queried them, so
 * whatever withholds those still applies and there is nothing to refuse, and
 * `outside_private_view` hands nothing to anybody.
 *
 * The four functions are what the catalogue can and cannot say about a
 * function's reads. `guarded_count` and `read_free_label` are both written with a
 * standard `BEGIN ATOMIC` body, so Postgres parsed each at creation: it recorded
 * that the first reads `tasks` and that the second reads no relation whatever, so
 * `function_borne_view` is a leak found through a view that names no relation
 * itself and `read_free_function_view` is certified on a proof rather than on a
 * promise.
 *
 * `dynamic_label` and `lying_immutable` are the two shapes of body the catalogue
 * never parses, and both must be refused. The first is ordinary `plpgsql` and
 * reads nothing, so refusing it is the sweep saying it cannot tell. The second is
 * the reason a declared volatility is not a second way in: it is declared
 * `IMMUTABLE`, which Postgres documents as a promise of no database lookups and
 * never verifies, and its body reads the guarded `tasks` anyway. Measured on
 * 1 September 2026 against PGlite 0.3.16, it is accepted, really returns that
 * table's count, and comes back with no recorded body and no dependency on any
 * relation, so a sweep trusting `provolatile` would certify a view handing out
 * rows of a table its reader could not touch.
 *
 * `both_view` is the case where the two answers collide: it hands
 * `authenticated` rows of a guarded table it could not have read, and it also
 * reads a schema this does not sweep. A proven leak beats an unproven one, so it
 * is reported once and as a leak.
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

  CREATE FUNCTION guarded_count() RETURNS bigint LANGUAGE sql STABLE
  BEGIN ATOMIC
    SELECT count(*) FROM tasks;
  END;
  CREATE FUNCTION read_free_label() RETURNS text LANGUAGE sql IMMUTABLE
  BEGIN ATOMIC
    SELECT 'label'::text;
  END;
  CREATE FUNCTION dynamic_label(n integer) RETURNS text LANGUAGE plpgsql STABLE AS $fn$
    BEGIN RETURN 'label ' || n::text; END;
  $fn$;
  CREATE FUNCTION lying_immutable() RETURNS bigint LANGUAGE plpgsql IMMUTABLE AS $fn$
    BEGIN RETURN (SELECT count(*) FROM tasks); END;
  $fn$;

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

  CREATE VIEW function_borne_view AS SELECT guarded_count() AS open_tasks;
  CREATE VIEW read_free_function_view AS SELECT read_free_label() AS label;
  CREATE VIEW dynamic_function_view AS SELECT dynamic_label(1) AS label;
  CREATE VIEW lying_immutable_view AS SELECT lying_immutable() AS open_tasks;

  CREATE VIEW both_view AS SELECT t.id, s.id AS secret_id FROM tasks t, vault.secrets s;

  GRANT SELECT ON leaking_view, invoker_view, unguarded_view TO anon, authenticated;
  GRANT SELECT ON ungranted_view, sealed_view TO authenticated;
  GRANT SELECT ON outside_view, stacked_outside_view, outside_invoker_view TO authenticated;
  GRANT SELECT ON sequence_view, sequence_invoker_view TO authenticated;
  GRANT SELECT ON function_borne_view, read_free_function_view TO authenticated;
  GRANT SELECT ON dynamic_function_view, lying_immutable_view TO authenticated;
  GRANT SELECT ON both_view TO authenticated;
  -- Held through membership rather than by name, which only has_table_privilege
  -- answers correctly.
  GRANT SELECT ON stacked_view TO reader;
`;

/** What a refusal says about the schema this fixture does not sweep. */
const OUTSIDE_THE_SWEPT_SCHEMA = {
  dependency: 'vault.secrets',
  reason: 'it is in the vault schema, which this does not sweep',
};

/** Builds the wrong schema in an in-process PostgreSQL. */
async function wrongSchema(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SCHEMA);
  return db;
}

describe('whatIsReachableThroughAView', () => {
  // One database and one sweep for the whole block. The fixture is read-only
  // from here: the sweep issues only SELECTs and no assertion below writes, so
  // every test was answering from an identical copy of one schema and paying a
  // PGlite boot for it.
  let db: PGlite;
  let sweep: ViewSweep;

  beforeAll(async () => {
    db = await wrongSchema();
    sweep = await whatIsReachableThroughAView(db);
  });

  afterAll(async () => {
    await db.close();
  });

  it('finds a view that runs as its owner over a guarded table', () => {
    const { leaks } = sweep;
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
  });

  it('finds a view that runs as its owner over a table the client may not select', () => {
    const { leaks } = sweep;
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
  });

  it('names both arms where both withhold the same table', () => {
    const { leaks } = sweep;
    expect(leaks.find((entry) => entry.view === 'sealed_view')).toEqual({
      view: 'sealed_view',
      reaches: [
        {
          role: 'authenticated',
          withheld: [{ table: 'sealed', reasons: ['no select privilege', 'row level security'] }],
        },
      ],
    });
  });

  it('follows a view over a view down to the guarded table under both', () => {
    const { leaks } = sweep;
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
  });

  it('follows a view over a function down to the guarded table the function reads', () => {
    const { leaks, unassessable } = sweep;
    // The view names no relation whatever, so the only route to `tasks` is
    // through the function's own recorded dependencies.
    expect(leaks.find((entry) => entry.view === 'function_borne_view')).toEqual({
      view: 'function_borne_view',
      reaches: [
        {
          role: 'authenticated',
          withheld: [{ table: 'tasks', reasons: ['row level security'] }],
        },
      ],
    });
    expect(unassessable.map((entry) => entry.view)).not.toContain('function_borne_view');
  });

  it('leaves alone a view that runs as whoever queried it', () => {
    const { leaks } = sweep;
    expect(leaks.map((entry) => entry.view)).not.toContain('invoker_view');
  });

  it('leaves alone a view over a table the client can already read for itself', () => {
    const { leaks } = sweep;
    expect(leaks.map((entry) => entry.view)).not.toContain('unguarded_view');
  });

  it('leaves alone a view no client role can reach', () => {
    const { leaks } = sweep;
    expect(leaks.map((entry) => entry.view)).not.toContain('private_view');
  });

  it('finds every leak and nothing else', () => {
    const { leaks } = sweep;
    expect(leaks.map((entry) => entry.view)).toEqual([
      'both_view',
      'function_borne_view',
      'leaking_view',
      'sealed_view',
      'stacked_view',
      'ungranted_view',
    ]);
  });

  it('refuses to certify a view that reads a schema it does not sweep', () => {
    const { unassessable } = sweep;
    expect(unassessable.find((entry) => entry.view === 'outside_view')).toEqual({
      view: 'outside_view',
      reachableBy: ['authenticated'],
      unmodelled: [OUTSIDE_THE_SWEPT_SCHEMA],
    });
  });

  it('refuses to certify a view that reads a relation kind it cannot model', () => {
    const { leaks, unassessable } = sweep;
    // A sequence is a relation has_table_privilege answers for and
    // relrowsecurity never means anything about, so neither arm of the leak
    // rule can speak for it and the honest answer is that nobody here knows.
    expect(unassessable.find((entry) => entry.view === 'sequence_view')).toEqual({
      view: 'sequence_view',
      reachableBy: ['authenticated'],
      unmodelled: [{ dependency: 'public.counter', reason: 'it is a sequence' }],
    });
    expect(leaks.map((entry) => entry.view)).not.toContain('sequence_view');
  });

  it('refuses to certify a view calling a function whose body the catalogue never parsed', () => {
    const { leaks, unassessable } = sweep;
    // Nothing anywhere records whether a plpgsql body reads a table, so the
    // sweep cannot say this view hands out nothing, and the refusal names the
    // function rather than only the view.
    expect(unassessable.find((entry) => entry.view === 'dynamic_function_view')).toEqual({
      view: 'dynamic_function_view',
      reachableBy: ['authenticated'],
      unmodelled: [
        {
          dependency: 'public.dynamic_label(n integer)',
          reason: 'the catalogue did not parse its body, so what it reads is recorded nowhere',
        },
      ],
    });
    expect(leaks.map((entry) => entry.view)).not.toContain('dynamic_function_view');
  });

  it('certifies a view calling a function whose recorded body reads no relation', () => {
    const { judged, leaks, unassessable } = sweep;
    // The catalogue parsed this body and recorded no relation under it, so the
    // view over it is answered for on a measurement rather than refused.
    expect(judged).toContain('read_free_function_view');
    expect(leaks.map((entry) => entry.view)).not.toContain('read_free_function_view');
    expect(unassessable.map((entry) => entry.view)).not.toContain('read_free_function_view');
  });

  it('refuses to certify a view calling a function that only declares it reads nothing', () => {
    const { judged, leaks, unassessable } = sweep;
    // Postgres never checks an IMMUTABLE declaration, and this one is false:
    // the body reads the guarded tasks. Trusting the marker would certify a
    // view handing out a count over rows its reader could not touch.
    expect(unassessable.find((entry) => entry.view === 'lying_immutable_view')).toEqual({
      view: 'lying_immutable_view',
      reachableBy: ['authenticated'],
      unmodelled: [
        {
          dependency: 'public.lying_immutable()',
          reason: 'the catalogue did not parse its body, so what it reads is recorded nowhere',
        },
      ],
    });
    expect(judged).not.toContain('lying_immutable_view');
    expect(leaks.map((entry) => entry.view)).not.toContain('lying_immutable_view');
  });

  it('carries the refusal down a view over a view', () => {
    const { leaks, unassessable } = sweep;
    // It names no relation at all itself, so a one-step reading would certify
    // it while the thing nobody can judge sits one level underneath.
    expect(unassessable.find((entry) => entry.view === 'stacked_outside_view')).toEqual({
      view: 'stacked_outside_view',
      reachableBy: ['authenticated'],
      unmodelled: [OUTSIDE_THE_SWEPT_SCHEMA],
    });
    expect(leaks.map((entry) => entry.view)).not.toContain('stacked_outside_view');
  });

  it('reports a view that both leaks and cannot be judged whole as a leak alone', () => {
    const { judged, leaks, unassessable } = sweep;
    // Rows really are handed out, which is a finding to act on, and the
    // unmodelled half is a request to go and look. Naming one view under both
    // would report one problem as two.
    expect(leaks.filter((entry) => entry.view === 'both_view')).toEqual([
      {
        view: 'both_view',
        reaches: [
          {
            role: 'authenticated',
            withheld: [{ table: 'tasks', reasons: ['row level security'] }],
          },
        ],
      },
    ]);
    expect(unassessable.map((entry) => entry.view)).not.toContain('both_view');
    expect(judged).toContain('both_view');
  });

  it('refuses only the views a client can reach, and nothing else', () => {
    const { unassessable } = sweep;
    expect(unassessable.map((entry) => entry.view)).toEqual([
      'dynamic_function_view',
      'lying_immutable_view',
      'outside_view',
      'sequence_view',
      'stacked_outside_view',
    ]);
  });

  it('certifies a view depending on what it cannot model with the rights of whoever queried it', () => {
    const { unassessable } = sweep;
    const refused = unassessable.map((entry) => entry.view);
    expect(refused).not.toContain('outside_invoker_view');
    expect(refused).not.toContain('sequence_invoker_view');
  });

  it('reports how much of the schema it really judged', () => {
    const { views, judged, judgedWithSomethingUnmodelled } = sweep;
    // Every view is swept and only some are judged, so a caller reporting a
    // pass can say what the answer covers instead of claiming the schema. The
    // five the sweep refused are outside the count as surely as the five it
    // passed over, because a view it could not answer for was not judged.
    expect(views).toHaveLength(18);
    expect(judged).toEqual([
      'both_view',
      'function_borne_view',
      'leaking_view',
      'read_free_function_view',
      'sealed_view',
      'stacked_view',
      'ungranted_view',
      'unguarded_view',
    ]);
    // And the one it answered for over a gap is recorded, so the sentence
    // cannot say nothing was left unmodelled while this one was.
    expect(judgedWithSomethingUnmodelled).toEqual(['both_view']);
  });

  it('says why it asked nothing of the views it passed over', () => {
    const { passedOver } = sweep;
    // Recorded rather than dropped, because a caller states one figure per
    // bucket and a view in none of them is a figure the reader cannot close.
    // Which of the two reasons it was matters: the first is a view written
    // correctly and the second is one nobody outside the database can reach.
    expect(passedOver).toEqual([
      { view: 'invoker_view', reason: 'it runs with invoker rights' },
      { view: 'outside_invoker_view', reason: 'it runs with invoker rights' },
      { view: 'outside_private_view', reason: 'no client role may select from it' },
      { view: 'private_view', reason: 'no client role may select from it' },
      { view: 'sequence_invoker_view', reason: 'it runs with invoker rights' },
    ]);
  });

  it('puts every view in exactly one bucket', () => {
    // The invariant the pass sentence rests on, held as arithmetic rather than
    // as a docblock sentence, because a sentence is what stopped being true
    // five times as the sweep moved underneath it. Stated here over a schema
    // that really exercises all three buckets, which the real migrations, with
    // one view and nothing to judge, cannot.
    expect(sweep.judged).toHaveLength(8);
    expect(sweep.unassessable).toHaveLength(5);
    expect(sweep.passedOver).toHaveLength(5);
    expect(reachedEveryView(sweep)).toBe(true);
  });
});

/**
 * Every spelling of the one reloption both readers turn on.
 *
 * Postgres stores a boolean reloption roughly as it was written, so a view is
 * every bit as likely to carry `security_invoker=on` as `security_invoker=true`
 * and the two mean the same thing. A predicate matching one spelling answers
 * false about a view that really does run with invoker rights, which the sweep
 * reads as an owner-rights view and publishes as a leak with a false claim, and
 * `compareSchemas` reads as a fact a level project lacks.
 *
 * `TRUE` and `On` are here because Postgres folds the value to lower case and
 * stops there, so they are the same two answers arrived at a second way rather
 * than two more spellings. `off` is here because the fix must not answer true
 * for a view that really does run as its owner.
 *
 * This builds a database of its own rather than joining the fixture above,
 * because that fixture's counts are enumerated to the view and a spelling is a
 * question about one predicate rather than another shape of leak.
 */
describe('an invoker view however the option is spelled', () => {
  const MEANS_INVOKER = ['true', 'on', '1', 'yes', 'TRUE', 'On'];

  /** One guarded table, one view per spelling, and one that runs as its owner. */
  async function viewsInEverySpelling(): Promise<PGlite> {
    const db = new PGlite();
    await db.exec(`
      CREATE ROLE authenticated NOLOGIN;
      CREATE TABLE tasks (id uuid PRIMARY KEY);
      ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
      GRANT SELECT ON tasks TO authenticated;
      CREATE VIEW owner_rights AS SELECT * FROM tasks;
      CREATE VIEW says_off WITH (security_invoker = off) AS SELECT * FROM tasks;
      GRANT SELECT ON owner_rights, says_off TO authenticated;
    `);
    for (const [index, spelling] of MEANS_INVOKER.entries()) {
      const view = `spelled_${String(index)}`;
      await db.exec(`
        CREATE VIEW ${view} WITH (security_invoker = ${spelling}) AS SELECT * FROM tasks;
        GRANT SELECT ON ${view} TO authenticated;
      `);
    }
    return db;
  }

  it('is passed over rather than published as a leak', async () => {
    const db = await viewsInEverySpelling();
    try {
      const { views, leaks } = await whatIsReachableThroughAView(db);
      // Each of these really does read tasks as whoever queried it, so the
      // policy on tasks applies and there is nothing here to hand out. Only the
      // two that really run as their owner are leaks.
      expect(views).toEqual([
        'owner_rights',
        'says_off',
        ...MEANS_INVOKER.map((_, index) => `spelled_${String(index)}`),
      ]);
      expect(leaks.map((entry) => entry.view)).toEqual(['owner_rights', 'says_off']);
    } finally {
      await db.close();
    }
  });

  it('answers alike for each, and false where the option is absent', async () => {
    const db = await viewsInEverySpelling();
    try {
      const { rows } = await db.query<{ relname: string; invoker: boolean }>(
        `SELECT c.relname, ${runsWithInvokerRights('c')} AS invoker
           FROM pg_class c
          WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'v'
          ORDER BY c.relname;`,
      );
      const answers = new Map(rows.map((row) => [row.relname, row.invoker]));
      expect(MEANS_INVOKER.map((_, index) => answers.get(`spelled_${String(index)}`))).toEqual(
        MEANS_INVOKER.map(() => true),
      );
      // A view carrying no reloptions at all has none of this to read, and that
      // is a view running as its owner rather than an unanswerable question, so
      // the predicate has to say false rather than null.
      expect(answers.get('owner_rights')).toBe(false);
      expect(answers.get('says_off')).toBe(false);
    } finally {
      await db.close();
    }
  });
});
