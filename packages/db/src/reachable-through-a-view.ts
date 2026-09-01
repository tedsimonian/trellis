import type { PGlite } from '@electric-sql/pglite';

/**
 * Whether any view in `public` can hand a client a row that client could not
 * have read from the table under it, measured rather than listed.
 *
 * A Postgres view runs with the rights of the role that **owns** it unless it
 * carries `security_invoker`, and every migration here runs as `postgres`,
 * which owns every table in `public`. So a view created the ordinary way reads
 * its tables with owner rights, row level security never applies to it, and a
 * grant of SELECT on that view hands the grantee every row of every gardener.
 * That is what `0005_tasks_immutability.sql` did to `task_view` and what
 * `0048_a_view_obeys_the_policies_under_it.sql` closed.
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
 *   - **Which views a client can reach** is asked with `has_table_privilege`
 *     rather than read off a grant list, so a privilege held through role
 *     membership counts the same as one granted by name.
 *   - **What a view really reads** is the rewrite rule's own dependencies,
 *     walked transitively, so a view over a view is followed to the tables
 *     underneath both.
 *   - **Whether that matters** is whether any table it reaches has row level
 *     security switched on. A view over tables that have none withholds
 *     nothing, so owner rights there hand out no row a reader could not have
 *     read anyway.
 */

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

/** A view that can hand a client role a row the policies would have withheld. */
export interface ViewLeak {
  /** The view's name in `public`. */
  readonly view: string;
  /** The client roles that may select from it, sorted. */
  readonly reachableBy: readonly string[];
  /** The tables it reads that have row level security on, sorted. */
  readonly guardedTables: readonly string[];
}

/** Every view and materialised view in `public`, with whether it runs as its invoker. */
const VIEWS = `
  SELECT view_class.relname::text AS view_name,
         COALESCE(
           (SELECT true
              FROM unnest(view_class.reloptions) AS option
             WHERE option = 'security_invoker=true'
             LIMIT 1),
           false) AS runs_as_invoker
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
 */
const VIEW_READS = `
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

/** Every table in `public` with row level security switched on. */
const GUARDED_TABLES = `
  SELECT guarded.relname::text AS table_name
    FROM pg_class guarded
    JOIN pg_namespace space ON space.oid = guarded.relnamespace
   WHERE space.nspname = 'public'
     AND guarded.relkind IN ('r', 'p')
     AND guarded.relrowsecurity;`;

/**
 * Which client roles may select from which view.
 *
 * `has_table_privilege` rather than a grant list, because a role that holds the
 * privilege through membership of another role holds it just as truly as one
 * granted it by name, and only this answers both.
 */
const READABLE_VIEWS = `
  SELECT view_class.relname::text AS view_name, client.rolname::text AS role_name
    FROM pg_class view_class
    JOIN pg_namespace space ON space.oid = view_class.relnamespace
    CROSS JOIN pg_roles client
   WHERE space.nspname = 'public'
     AND view_class.relkind IN ('v', 'm')
     AND client.rolname = ANY ($1)
     AND has_table_privilege(client.oid, view_class.oid, 'SELECT');`;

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

/** Reads whether each view runs with the rights of whoever queried it. */
async function invokerRights(db: PGlite): Promise<ReadonlyMap<string, boolean>> {
  const rows = await db.query<{ view_name: string; runs_as_invoker: boolean }>(VIEWS);
  return new Map(rows.rows.map((row) => [row.view_name, row.runs_as_invoker]));
}

/** Reads what each view names directly, one step out. */
async function directReads(db: PGlite): Promise<ReadonlyMap<string, readonly string[]>> {
  const rows = await db.query<{ view_name: string; read_name: string }>(VIEW_READS);
  const reads = new Map<string, string[]>();
  for (const row of rows.rows) {
    const named = reads.get(row.view_name) ?? [];
    named.push(row.read_name);
    reads.set(row.view_name, named);
  }
  return reads;
}

/** Reads which client roles may select from which view. */
async function readableViews(db: PGlite): Promise<ReadonlyMap<string, readonly string[]>> {
  const rows = await db.query<{ view_name: string; role_name: string }>(READABLE_VIEWS, [
    [...CLIENT_ROLES],
  ]);
  const readable = new Map<string, string[]>();
  for (const row of rows.rows) {
    const roles = readable.get(row.view_name) ?? [];
    roles.push(row.role_name);
    readable.set(row.view_name, roles);
  }
  return readable;
}

/** Reads which tables withhold rows from anybody the policies do not name. */
async function guardedTables(db: PGlite): Promise<ReadonlySet<string>> {
  const rows = await db.query<{ table_name: string }>(GUARDED_TABLES);
  return new Set(rows.rows.map((row) => row.table_name));
}

/**
 * Every relation one view reaches, following a view over a view to the tables
 * under both.
 *
 * @param view - The view to walk out from.
 * @param reads - What each view names directly.
 * @returns Every relation it reads, at any depth.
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

/** Sorts names so a report reads the same on every run. */
function sorted(names: Iterable<string>): readonly string[] {
  return [...names].sort((left, right) => left.localeCompare(right));
}

/**
 * Every view a client role can read that would hand it rows a policy withholds.
 *
 * A view is a leak where all three hold: a client role may select from it, it
 * reads at least one table with row level security on, and it does not run with
 * the rights of whoever queried it. A view failing any one of the three hands
 * out nothing the reader could not have read from the tables themselves.
 *
 * A view that deliberately publishes something across gardeners would show up
 * here, and that is the intent: such a view is a decision about what the product
 * discloses rather than something a check should pass over in silence.
 *
 * @param db - The database to measure, built from the migrations.
 * @returns One entry per leaking view, empty where there are none.
 * @throws {Error} When the view graph loops.
 */
export async function viewsThatBypassRowLevelSecurity(db: PGlite): Promise<readonly ViewLeak[]> {
  const [invoker, reads, readable, guarded] = await Promise.all([
    invokerRights(db),
    directReads(db),
    readableViews(db),
    guardedTables(db),
  ]);

  const leaks: ViewLeak[] = [];
  for (const [view, runsAsInvoker] of invoker) {
    const roles = readable.get(view) ?? [];
    if (runsAsInvoker || roles.length === 0) continue;
    const behind = [...everythingRead(view, reads)].filter((name) => guarded.has(name));
    if (behind.length === 0) continue;
    leaks.push({ view, reachableBy: sorted(roles), guardedTables: sorted(behind) });
  }
  return leaks.sort((left, right) => left.view.localeCompare(right.view));
}
