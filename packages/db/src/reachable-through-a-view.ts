import type { PGlite } from '@electric-sql/pglite';

/**
 * Whether any view in `public` can hand a client a row that client could not
 * have read from the table under it, measured rather than listed.
 *
 * A Postgres view runs with the rights of the role that **owns** it unless it
 * carries `security_invoker`, and every migration here runs as `postgres`,
 * which owns every table in `public`. So a view created the ordinary way reads
 * its tables with owner rights, whatever withholds those tables from a client
 * never applies to it, and a grant of SELECT on that view hands the grantee
 * every row of every gardener. That is what `0005_tasks_immutability.sql` did to
 * `task_view` and what `0048_a_view_obeys_the_policies_under_it.sql` closed.
 *
 * **Nothing in this repository could see it.** `pnpm db:verify` builds a
 * database from the same migrations, so the same fault is present there and
 * every probe over it stayed green; `pnpm db:drift` reports only what a hosted
 * project *lacks* against the repository, and the repository was the thing that
 * was wrong. The defect is invisible from the table side as well: the policy on
 * `tasks` is real and answers correctly to anybody who reads the table, so a
 * probe of the table proves nothing at all about the view beside it.
 *
 * So this names no view, exactly as `left-behind.ts` names no table, and for
 * the same reason: a check that names `task_view` proves nothing about the
 * second view, and the second view is what a migration six months from now
 * adds. Every reading below is taken off the catalogue the migrations built.
 *
 *   - **Which relations a client can reach** is asked with `has_table_privilege`
 *     rather than read off a grant list, so a privilege held through role
 *     membership counts the same as one granted by name. The same question
 *     answers for the view and for the tables under it, because both halves of
 *     the comparison have to be read the same way to be comparable at all.
 *   - **What a view really reads** is the rewrite rule's own dependencies,
 *     walked transitively, so a view over a view is followed to the tables
 *     underneath both.
 *   - **Whether that matters** is whether the client could have read those
 *     tables for itself, which is one sentence with two arms: it holds no
 *     SELECT on the table at all, or the table has row level security on.
 *     Either way the view hands it a row the table would not have.
 *
 * The second arm was the whole of that third reading for thirty-four minutes on
 * 1 September 2026, between `0516906` and `e315359b`, and it never left this
 * branch. On its own it is too narrow to be worth having: it reports an
 * owner-rights view as safe wherever what withholds the table is the missing
 * grant rather than a policy. Eight tables in `public` are in exactly that
 * state, granted to neither role a client connects as and left with row level
 * security off: `task_candidates`, `crop_conflicts`, `crop_corrections`,
 * `crop_revisions`, `enum_extensions`, `planting_stage_events`,
 * `weather_snapshots` and `weather_observations`. `planting_stage_events` is the
 * live path rather than a hypothetical one, because the diary's
 * first-of-the-year badge is waiting on that table becoming readable, and the
 * natural way to publish it is a view.
 *
 * **What it covers is `public`, and a view reaching outside it fails rather
 * than passes.** Every reading above is scoped to that one schema, so a view
 * reading a table in `auth` or anywhere else is one this cannot judge: it does
 * not know whether that table withholds anything, so it cannot say the view
 * hands out nothing. "I cannot answer" is not "no", and a sweep that quietly
 * treated it as one would be back to the false assurance this whole module
 * exists to remove, so such a view is reported as un-assessable and fails the
 * run. There is deliberately no allowlist and no way to except one: nothing in
 * the migrations reads outside `public` today, so nothing needs an exception,
 * and an exception mechanism is what eventually gets a wrong entry added to
 * make something pass. A cross-schema view is a decision for whoever writes it.
 */

/**
 * Whether a view reads its tables as whoever queried it, as one SQL predicate.
 *
 * One spelling rather than two, because `pnpm db:verify` asks this question of
 * a database built from the migrations and `pnpm db:drift` asks it of a hosted
 * project, and a second copy is a second chance to ask two different questions
 * and call the difference drift. That is the reasoning `SCHEMA_QUESTIONS`
 * already states about being one list; this is the same argument one level
 * down, about the one predicate both of its readers turn on.
 *
 * @param alias - What the caller's own query calls its `pg_class` row.
 * @returns A boolean expression over that row.
 */
export function runsWithInvokerRights(alias: string): string {
  return `${alias}.reloptions @> array['security_invoker=true']`;
}

/**
 * The roles a client connects as, which is the one thing here that had to be
 * written down rather than measured.
 *
 * No catalogue distinguishes a role somebody reaches over the internet from one
 * the engine holds. `authenticated` is the signed-in mobile client and `anon`
 * is the same request with no session behind it, and both are reachable by
 * anybody holding the publishable key, which ships inside the installed app.
 * `trellis_app` and `service_role` are deliberately not here: the first is the
 * engine's own role and carries `tasks_engine_all`, and the second bypasses row
 * level security outright, so neither is a role a view could leak anything to.
 *
 * `anon` exists on a hosted Supabase project and not on a database built from
 * these migrations, so a role that is absent is skipped rather than being an
 * error.
 */
export const CLIENT_ROLES: readonly string[] = ['anon', 'authenticated'];

/** Why a client role could not have read a table's rows for itself. */
export type WithholdingReason = 'no select privilege' | 'row level security';

/** One table behind a view that a client role could not have read directly. */
export interface WithheldTable {
  /** The table's name in `public`. */
  readonly table: string;
  /** Which arms held, so a reader can tell a missing grant from a policy. */
  readonly reasons: readonly WithholdingReason[];
}

/** One client role a view hands rows to, and which tables those rows come from. */
export interface ViewReach {
  /** The role that may select from the view. */
  readonly role: string;
  /** The tables it reaches through the view but not directly, sorted. */
  readonly withheld: readonly WithheldTable[];
}

/** A view that can hand a client role a row it could not have read for itself. */
export interface ViewLeak {
  /** The view's name in `public`. */
  readonly view: string;
  /** One entry per client role it leaks to, in the order `CLIENT_ROLES` is read. */
  readonly reaches: readonly ViewReach[];
}

/**
 * A view a client can reach that reads outside `public`, so the sweep cannot
 * say what it hands out.
 *
 * Kept apart from `ViewLeak` rather than folded into it, because the two are
 * different claims: one says rows really are handed out, and this one says
 * nobody here knows. Both fail the run and a reader has to be able to tell
 * which they are looking at.
 */
export interface UnassessableView {
  /** The view's name in `public`. */
  readonly view: string;
  /** The client roles that may select from it, sorted. */
  readonly reachableBy: readonly string[];
  /** The relations outside `public` it reads, schema-qualified and sorted. */
  readonly outside: readonly string[];
}

/** What one sweep of the views in `public` found, which is two different things. */
export interface ViewSweep {
  /** Views that hand a client role rows it could not have read for itself. */
  readonly leaks: readonly ViewLeak[];
  /** Views the sweep refuses to certify because it cannot judge them. */
  readonly unassessable: readonly UnassessableView[];
}

/** Every view and materialised view in `public`, with whether it runs as its invoker. */
const VIEWS = `
  SELECT view_class.relname::text AS view_name,
         COALESCE(${runsWithInvokerRights('view_class')}, false) AS runs_as_invoker
    FROM pg_class view_class
    JOIN pg_namespace space ON space.oid = view_class.relnamespace
   WHERE space.nspname = 'public'
     AND view_class.relkind IN ('v', 'm');`;

/**
 * Every relation a view reads, one step out.
 *
 * A view's body is a rewrite rule, and the rule depends on each relation it
 * names, so the catalogue already holds this and nothing has to parse SQL to
 * find it. The self-reference is dropped because the rule depends on the view
 * it belongs to as well as on what that view reads.
 *
 * The two halves the walk needs are asked as two queries over the same join
 * rather than one, because they are answered differently: what a view reads
 * inside `public` is followed and judged, and what it reads outside is the
 * thing the sweep refuses to certify. Reading them apart is what keeps the walk
 * scoped to `public` while still knowing that it stopped short.
 */
const READS_WITHIN_PUBLIC = `
  SELECT DISTINCT view_class.relname::text AS view_name,
                  read_class.relname::text AS read_name
    FROM pg_depend dependency
    JOIN pg_rewrite rule
      ON rule.oid = dependency.objid
     AND dependency.classid = 'pg_rewrite'::regclass
    JOIN pg_class view_class ON view_class.oid = rule.ev_class
    JOIN pg_class read_class
      ON read_class.oid = dependency.refobjid
     AND dependency.refclassid = 'pg_class'::regclass
    JOIN pg_namespace view_space ON view_space.oid = view_class.relnamespace
    JOIN pg_namespace read_space ON read_space.oid = read_class.relnamespace
   WHERE view_class.relkind IN ('v', 'm')
     AND read_class.relkind IN ('r', 'p', 'v', 'm')
     AND view_space.nspname = 'public'
     AND read_space.nspname = 'public'
     AND view_class.oid <> read_class.oid;`;

/** Every relation a view in `public` reads that lives somewhere else. */
const READS_OUTSIDE_PUBLIC = `
  SELECT DISTINCT view_class.relname::text AS view_name,
                  (read_space.nspname || '.' || read_class.relname)::text AS read_name
    FROM pg_depend dependency
    JOIN pg_rewrite rule
      ON rule.oid = dependency.objid
     AND dependency.classid = 'pg_rewrite'::regclass
    JOIN pg_class view_class ON view_class.oid = rule.ev_class
    JOIN pg_class read_class
      ON read_class.oid = dependency.refobjid
     AND dependency.refclassid = 'pg_class'::regclass
    JOIN pg_namespace view_space ON view_space.oid = view_class.relnamespace
    JOIN pg_namespace read_space ON read_space.oid = read_class.relnamespace
   WHERE view_class.relkind IN ('v', 'm')
     AND read_class.relkind IN ('r', 'p', 'v', 'm')
     AND view_space.nspname = 'public'
     AND read_space.nspname <> 'public'
     AND view_class.oid <> read_class.oid;`;

/**
 * Every table in `public`, with whether it withholds rows by policy.
 *
 * Tables alone, because a view under a view is not something a client reads
 * directly either, so the question of what it could have read for itself is
 * only ever asked of the tables the walk ends at.
 */
const TABLES = `
  SELECT table_class.relname::text AS table_name,
         table_class.relrowsecurity AS row_level_security
    FROM pg_class table_class
    JOIN pg_namespace space ON space.oid = table_class.relnamespace
   WHERE space.nspname = 'public'
     AND table_class.relkind IN ('r', 'p');`;

/**
 * Which client roles may select from which relation, views and tables alike.
 *
 * `has_table_privilege` rather than a grant list, because a role that holds the
 * privilege through membership of another role holds it just as truly as one
 * granted it by name, and only this answers both. One question for the view and
 * for the tables under it, so the two sides of "could it have read this
 * anyway" cannot come to be read two different ways.
 */
const SELECTABLE = `
  SELECT relation.relname::text AS relation_name, client.rolname::text AS role_name
    FROM pg_class relation
    JOIN pg_namespace space ON space.oid = relation.relnamespace
    CROSS JOIN pg_roles client
   WHERE space.nspname = 'public'
     AND relation.relkind IN ('r', 'p', 'v', 'm')
     AND client.rolname = ANY ($1)
     AND has_table_privilege(client.oid, relation.oid, 'SELECT');`;

/**
 * How many times the walk out from a view may go round before it is called a
 * loop.
 *
 * Postgres refuses a view that reads itself, directly or through another view,
 * so a cycle here is not reachable today. The ceiling is here so that if one
 * ever became reachable it fails `pnpm db:verify` rather than hanging it, which
 * is the same reasoning `left-behind.ts` states for its own.
 */
const MAX_WALK_ROUNDS = 32;

/** Sorts names so a report reads the same on every run. */
function sorted(names: Iterable<string>): readonly string[] {
  return [...names].sort((left, right) => left.localeCompare(right));
}

/** Sorts either half of a sweep, so a report reads the same on every run. */
function byView<Entry extends { readonly view: string }>(entries: readonly Entry[]): Entry[] {
  return [...entries].sort((left, right) => left.view.localeCompare(right.view));
}

/** Reads whether each view runs with the rights of whoever queried it. */
async function invokerRights(db: PGlite): Promise<ReadonlyMap<string, boolean>> {
  const rows = await db.query<{ view_name: string; runs_as_invoker: boolean }>(VIEWS);
  return new Map(rows.rows.map((row) => [row.view_name, row.runs_as_invoker]));
}

/**
 * Reads what each view names directly, one step out.
 *
 * @param db - The database to measure.
 * @param sql - Either the reads inside `public` or the reads beyond it.
 * @returns One entry per view that reads anything the question asked about.
 */
async function directReads(
  db: PGlite,
  sql: string,
): Promise<ReadonlyMap<string, readonly string[]>> {
  const rows = await db.query<{ view_name: string; read_name: string }>(sql);
  const reads = new Map<string, string[]>();
  for (const row of rows.rows) {
    const named = reads.get(row.view_name) ?? [];
    named.push(row.read_name);
    reads.set(row.view_name, named);
  }
  return reads;
}

/** Reads which tables exist and which of them withhold rows by policy. */
async function tables(db: PGlite): Promise<ReadonlyMap<string, boolean>> {
  const rows = await db.query<{ table_name: string; row_level_security: boolean }>(TABLES);
  return new Map(rows.rows.map((row) => [row.table_name, row.row_level_security]));
}

/**
 * Reads what each client role may select, one entry per role in `CLIENT_ROLES`.
 *
 * A role the database does not have gets an empty entry rather than none, so a
 * reader never has to tell an absent role from one that may read nothing.
 */
async function selectable(db: PGlite): Promise<ReadonlyMap<string, ReadonlySet<string>>> {
  const rows = await db.query<{ relation_name: string; role_name: string }>(SELECTABLE, [
    [...CLIENT_ROLES],
  ]);
  const may = new Map(sorted(CLIENT_ROLES).map((role): [string, Set<string>] => [role, new Set()]));
  for (const row of rows.rows) may.get(row.role_name)?.add(row.relation_name);
  return may;
}

/**
 * Every relation in `public` one view reaches, following a view over a view to
 * the tables under both.
 *
 * @param view - The view to walk out from.
 * @param reads - What each view names directly, inside `public`.
 * @returns Every relation in `public` it reads, at any depth.
 * @throws {Error} When the walk did not settle, which means the graph loops.
 */
function everythingRead(
  view: string,
  reads: ReadonlyMap<string, readonly string[]>,
): ReadonlySet<string> {
  const reached = new Set<string>(reads.get(view) ?? []);
  for (let round = 0; round < MAX_WALK_ROUNDS; round += 1) {
    let grew = false;
    for (const name of [...reached]) {
      for (const deeper of reads.get(name) ?? []) {
        if (reached.has(deeper)) continue;
        reached.add(deeper);
        grew = true;
      }
    }
    if (!grew) return reached;
  }
  throw new Error(
    `A walk out from the view ${view} did not settle in ${String(MAX_WALK_ROUNDS)} rounds, so one view in public reads itself.`,
  );
}

/**
 * Why one table's rows were not this role's to read.
 *
 * @param guarded - Whether the table has row level security on.
 * @param maySelect - Whether the role holds SELECT on the table itself.
 * @returns Both arms where both held, empty where the role could read it.
 */
function withholdingReasons(guarded: boolean, maySelect: boolean): readonly WithholdingReason[] {
  const reasons: WithholdingReason[] = [];
  if (!maySelect) reasons.push('no select privilege');
  if (guarded) reasons.push('row level security');
  return reasons;
}

/**
 * The tables behind a view that one role reaches through it and not directly.
 *
 * A reached name the table list does not hold is a view rather than a table,
 * because the walk only ever reaches relations in `public` and only tables and
 * views can be one, so it is passed over: what a client could have read for
 * itself is a question about the tables the walk ends at.
 *
 * @param behind - Every relation in `public` the view reads, at any depth.
 * @param known - Every table in `public`, with whether it is guarded.
 * @param maySelect - What this role may select for itself.
 * @returns One entry per withheld table, sorted, empty where none is.
 */
function withheldFrom(
  behind: ReadonlySet<string>,
  known: ReadonlyMap<string, boolean>,
  maySelect: ReadonlySet<string>,
): readonly WithheldTable[] {
  const withheld: WithheldTable[] = [];
  for (const table of sorted(behind)) {
    const guarded = known.get(table);
    if (guarded === undefined) continue;
    const reasons = withholdingReasons(guarded, maySelect.has(table));
    if (reasons.length > 0) withheld.push({ table, reasons });
  }
  return withheld;
}

/**
 * Which client roles may select from one view.
 *
 * @param view - The view being judged.
 * @param mayRead - What each client role may select for itself.
 * @returns The roles that reach it, in the order `CLIENT_ROLES` is read.
 */
function rolesThatReach(
  view: string,
  mayRead: ReadonlyMap<string, ReadonlySet<string>>,
): readonly string[] {
  const roles: string[] = [];
  for (const [role, maySelect] of mayRead) if (maySelect.has(view)) roles.push(role);
  return roles;
}

/**
 * Whether one view hands any client role rows it could not have read itself.
 *
 * @param view - The view being judged.
 * @param behind - Every relation in `public` it reads, at any depth.
 * @param known - Every table in `public`, with whether it is guarded.
 * @param mayRead - What each client role may select for itself.
 * @returns The one leak, or nothing where the view leaks to nobody.
 */
function leakOf(
  view: string,
  behind: ReadonlySet<string>,
  known: ReadonlyMap<string, boolean>,
  mayRead: ReadonlyMap<string, ReadonlySet<string>>,
): readonly ViewLeak[] {
  const reaches: ViewReach[] = [];
  for (const [role, maySelect] of mayRead) {
    if (!maySelect.has(view)) continue;
    const withheld = withheldFrom(behind, known, maySelect);
    if (withheld.length > 0) reaches.push({ role, withheld });
  }
  return reaches.length > 0 ? [{ view, reaches }] : [];
}

/** Every relation outside `public` a set of relations reads between them. */
function outsideReadsOf(
  reached: Iterable<string>,
  beyond: ReadonlyMap<string, readonly string[]>,
): readonly string[] {
  const named = new Set<string>();
  for (const name of reached) for (const outside of beyond.get(name) ?? []) named.add(outside);
  return sorted(named);
}

/**
 * Whether one view reads something the sweep cannot judge.
 *
 * A view no client role can select is passed over for the reason one that leaks
 * to nobody is: it hands nothing to anybody, so there is no assurance being
 * asked for and none to refuse.
 *
 * @param view - The view being judged.
 * @param behind - Every relation in `public` it reads, at any depth.
 * @param beyond - What each view reads outside `public`, one step out.
 * @param mayRead - What each client role may select for itself.
 * @returns The one refusal, or nothing where the view was assessable.
 */
function refusalOf(
  view: string,
  behind: ReadonlySet<string>,
  beyond: ReadonlyMap<string, readonly string[]>,
  mayRead: ReadonlyMap<string, ReadonlySet<string>>,
): readonly UnassessableView[] {
  const outside = outsideReadsOf([view, ...behind], beyond);
  const reachableBy = rolesThatReach(view, mayRead);
  if (outside.length === 0 || reachableBy.length === 0) return [];
  return [{ view, reachableBy, outside }];
}

/**
 * What every view in `public` hands a client, and which of them could not be
 * judged at all.
 *
 * A view is a leak for a client role where all three hold: the role may select
 * from it, it does not run with the rights of whoever queried it, and at least
 * one table it reads is one that role could not have read for itself. A view
 * failing any one of the three hands out nothing the reader could not have read
 * from the tables themselves.
 *
 * A view that deliberately publishes something across gardeners would show up
 * here, and that is the intent: such a view is a decision about what the product
 * discloses rather than something a check should pass over in silence.
 *
 * A view a client can reach that runs as its owner and reads outside `public`
 * is neither certified nor called a leak; it is reported as un-assessable,
 * because the sweep reads one schema and cannot say what a table in another one
 * withholds. Both halves of the answer fail the run.
 *
 * @param db - The database to measure, built from the migrations.
 * @returns The leaks and the refusals, each sorted by view, both empty where
 *   every view in `public` is fine.
 * @throws {Error} When the view graph loops.
 */
export async function whatIsReachableThroughAView(db: PGlite): Promise<ViewSweep> {
  const [invoker, reads, beyond, mayRead, known] = await Promise.all([
    invokerRights(db),
    directReads(db, READS_WITHIN_PUBLIC),
    directReads(db, READS_OUTSIDE_PUBLIC),
    selectable(db),
    tables(db),
  ]);

  const leaks: ViewLeak[] = [];
  const unassessable: UnassessableView[] = [];
  for (const [view, runsAsInvoker] of invoker) {
    if (runsAsInvoker) continue;
    const behind = everythingRead(view, reads);
    leaks.push(...leakOf(view, behind, known, mayRead));
    unassessable.push(...refusalOf(view, behind, beyond, mayRead));
  }
  return { leaks: byView(leaks), unassessable: byView(unassessable) };
}
