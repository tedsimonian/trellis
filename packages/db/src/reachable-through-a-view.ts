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
 * grant rather than a policy. On a database built from these migrations, where
 * twenty-two of the thirty tables in `public` carry row level security, eight are
 * in exactly that state: granted to neither role a client connects as and left
 * with it off, which is `task_candidates`, `crop_conflicts`, `crop_corrections`,
 * `crop_revisions`, `enum_extensions`, `planting_stage_events`,
 * `weather_snapshots` and `weather_observations`. `planting_stage_events` is the
 * live path rather than a hypothetical one, because the diary's
 * first-of-the-year badge is waiting on that table becoming readable, and the
 * natural way to publish it is a view.
 *
 * That premise is about this repository's own database and never about a hosted
 * one, which is why both arms are carried rather than whichever one covers the
 * database in front of you. A hosted Supabase project runs the platform's own
 * `ensure_rls` event trigger, so all thirty carry row level security there,
 * measured on the development project on 1 September 2026; the policy arm covers
 * every table on that side and the grant arm adds nothing, and here it is the
 * other way about for those eight. A premise true of one database and quietly
 * claimed of both is the same false assurance this module exists to remove, said
 * one layer up.
 *
 * **What this models is a table or a view in `public`, and a view reading
 * anything else fails rather than passes.** The three readings above are all
 * scoped that way, so a relation in another schema, a foreign table, a sequence
 * and whatever the next catalogue entry turns out to be are alike: this cannot
 * say what they withhold, so it cannot say the view over them hands out
 * nothing. "I cannot answer" is not "no", and a sweep that quietly treated it as
 * one would be back to the false assurance this whole module exists to remove.
 * So such a view is reported as un-assessable and fails the run, naming both the
 * view and the relation that stopped it. That is one rule rather than one per
 * shape of gap, because two rules for one idea are two places for them to
 * disagree. There is deliberately no allowlist and no way to except a view from
 * it: nothing in the migrations reads anything unmodelled today, so nothing
 * needs an exception, and an exception mechanism is what eventually gets a wrong
 * entry added to make something pass.
 */

/** The one schema this sweeps, named once so the SQL and the reading agree. */
const SWEPT_SCHEMA = 'public';

/** Relation kinds the walk reads as a table, so it can ask what withholds them. */
const TABLE_KINDS: ReadonlySet<string> = new Set(['r', 'p']);

/**
 * What a relation kind this cannot model is, so a refusal names the thing rather
 * than a catalogue letter.
 *
 * It is a vocabulary for the report and never a list of what is allowed: a kind
 * missing from here is refused exactly as one present is, and named by its
 * letter so the next reader can look it up.
 */
const KIND_NAMES: ReadonlyMap<string, string> = new Map([
  ['f', 'a foreign table'],
  ['S', 'a sequence'],
  ['c', 'a composite type'],
  ['i', 'an index'],
  ['I', 'a partitioned index'],
  ['t', 'a TOAST table'],
]);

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
const CLIENT_ROLES: readonly string[] = ['anon', 'authenticated'];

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

/** One relation behind a view that the walk has no way to judge. */
export interface UnmodelledRead {
  /** The relation, schema-qualified. */
  readonly relation: string;
  /** What stopped it being modelled, in the words the report prints. */
  readonly reason: string;
}

/**
 * A view a client can reach that reads something the walk cannot model, so the
 * sweep cannot say what it hands out.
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
  /** What it reads that the walk does not model, sorted. */
  readonly unmodelled: readonly UnmodelledRead[];
}

/**
 * What one sweep of the views in `public` found, and how much of `public` it
 * really covered.
 *
 * The coverage is here so a caller reporting a pass can say what was examined
 * rather than claiming the whole schema. A green run that examined nothing at
 * all and a green run that examined every view are different facts, and a
 * message derived from these two lists cannot state the second when the first
 * is true.
 */
export interface ViewSweep {
  /** Every view in `public`, sorted, whether or not it had to be judged. */
  readonly views: readonly string[];
  /** The views judged whole, which excludes any the sweep then refused to certify. */
  readonly judged: readonly string[];
  /** Views that hand a client role rows it could not have read for itself. */
  readonly leaks: readonly ViewLeak[];
  /** Views the sweep refuses to certify because it cannot judge them whole. */
  readonly unassessable: readonly UnassessableView[];
}

/** Every view and materialised view in `public`, with whether it runs as its invoker. */
const VIEWS = `
  SELECT view_class.relname::text AS view_name,
         COALESCE(${runsWithInvokerRights('view_class')}, false) AS runs_as_invoker
    FROM pg_class view_class
    JOIN pg_namespace space ON space.oid = view_class.relnamespace
   WHERE space.nspname = '${SWEPT_SCHEMA}'
     AND view_class.relkind IN ('v', 'm');`;

/**
 * Every relation a view names directly, whatever and wherever it is.
 *
 * A view's body is a rewrite rule, and the rule depends on each relation it
 * names, so the catalogue already holds this and nothing has to parse SQL to
 * find it. The self-reference is dropped because the rule depends on the view
 * it belongs to as well as on what that view reads.
 *
 * Nothing is filtered out by schema or by kind here, and that is the whole
 * point: what this cannot model still has to be seen, or the sweep certifies a
 * view whose tables it never looked at. Deciding which reads are modelled is
 * done on the answers rather than in the question.
 */
const VIEW_READS = `
  SELECT DISTINCT view_class.relname::text AS view_name,
                  read_space.nspname::text AS read_schema,
                  read_class.relname::text AS read_name,
                  read_class.relkind::text AS read_kind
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
     AND view_space.nspname = '${SWEPT_SCHEMA}'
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
   WHERE space.nspname = '${SWEPT_SCHEMA}'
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
   WHERE space.nspname = '${SWEPT_SCHEMA}'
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

/** One row of `VIEW_READS`, before it is sorted into the three kinds of read. */
interface ReadRow {
  readonly view_name: string;
  readonly read_schema: string;
  readonly read_name: string;
  readonly read_kind: string;
}

/** What one view names directly, sorted into what the walk can do with each. */
interface DirectReads {
  /** Views in `public` it names, which the walk follows. */
  readonly views: string[];
  /** Tables in `public` it names, which the walk judges. */
  readonly tables: string[];
  /** What it names that the walk cannot model at all. */
  readonly unmodelled: UnmodelledRead[];
}

/** What a view that names nothing reads, so a lookup never has to answer null. */
const NOTHING_READ: DirectReads = { views: [], tables: [], unmodelled: [] };

/** Sorts names so a report reads the same on every run. */
function sorted(names: Iterable<string>): readonly string[] {
  return [...names].sort((left, right) => left.localeCompare(right));
}

/** Sorts either half of a sweep, so a report reads the same on every run. */
function byView<Entry extends { readonly view: string }>(entries: readonly Entry[]): Entry[] {
  return [...entries].sort((left, right) => left.view.localeCompare(right.view));
}

/**
 * Why the walk cannot model one relation a view reads.
 *
 * @param schema - The schema the relation lives in.
 * @param kind - Its `relkind` in the catalogue.
 * @returns The reason, or null where it is a table or a view this sweeps.
 */
function unmodelledReason(schema: string, kind: string): string | null {
  if (schema !== SWEPT_SCHEMA) return `it is in the ${schema} schema, which this does not sweep`;
  if (TABLE_KINDS.has(kind) || kind === 'v' || kind === 'm') return null;
  return `it is ${KIND_NAMES.get(kind) ?? `a relation of kind ${kind}`}`;
}

/** Files one read under whichever of the three the walk can do with it. */
function place(row: ReadRow, into: DirectReads): void {
  const reason = unmodelledReason(row.read_schema, row.read_kind);
  if (reason !== null) {
    into.unmodelled.push({ relation: `${row.read_schema}.${row.read_name}`, reason });
    return;
  }
  if (TABLE_KINDS.has(row.read_kind)) into.tables.push(row.read_name);
  else into.views.push(row.read_name);
}

/** Reads whether each view runs with the rights of whoever queried it. */
async function invokerRights(db: PGlite): Promise<ReadonlyMap<string, boolean>> {
  const rows = await db.query<{ view_name: string; runs_as_invoker: boolean }>(VIEWS);
  return new Map(rows.rows.map((row) => [row.view_name, row.runs_as_invoker]));
}

/** Reads what each view names directly, one step out. */
async function directReads(db: PGlite): Promise<ReadonlyMap<string, DirectReads>> {
  const rows = await db.query<ReadRow>(VIEW_READS);
  const reads = new Map<string, DirectReads>();
  for (const row of rows.rows) {
    const named = reads.get(row.view_name) ?? { views: [], tables: [], unmodelled: [] };
    place(row, named);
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

/** What one relation names directly, or nothing where it names nothing. */
function readsOf(reads: ReadonlyMap<string, DirectReads>, name: string): DirectReads {
  return reads.get(name) ?? NOTHING_READ;
}

/**
 * Every view in `public` one view reaches, so a view over a view is followed to
 * whatever is under both.
 *
 * @param view - The view to walk out from.
 * @param reads - What each view names directly.
 * @returns Every view it reads, at any depth, itself excluded.
 * @throws {Error} When the walk did not settle, which means the graph loops.
 */
function viewsBehind(view: string, reads: ReadonlyMap<string, DirectReads>): ReadonlySet<string> {
  const reached = new Set<string>(readsOf(reads, view).views);
  for (let round = 0; round < MAX_WALK_ROUNDS; round += 1) {
    let grew = false;
    for (const name of [...reached]) {
      for (const deeper of readsOf(reads, name).views) {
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

/** Every table in `public` a run of relations reads between them. */
function tablesFrom(
  sources: readonly string[],
  reads: ReadonlyMap<string, DirectReads>,
): ReadonlySet<string> {
  const behind = new Set<string>();
  for (const source of sources)
    for (const table of readsOf(reads, source).tables) behind.add(table);
  return behind;
}

/** Everything a run of relations reads between them that the walk cannot model. */
function unmodelledFrom(
  sources: readonly string[],
  reads: ReadonlyMap<string, DirectReads>,
): readonly UnmodelledRead[] {
  const named = new Map<string, UnmodelledRead>();
  for (const source of sources)
    for (const read of readsOf(reads, source).unmodelled) named.set(read.relation, read);
  return [...named.values()].sort((left, right) => left.relation.localeCompare(right.relation));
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
 * @param behind - Every table in `public` the view reads, at any depth.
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
    const reasons = withholdingReasons(known.get(table) === true, maySelect.has(table));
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
 * @param behind - Every table in `public` it reads, at any depth.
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

/**
 * Whether one view reads something the walk cannot model.
 *
 * @param view - The view being judged.
 * @param reachableBy - The client roles that may select from it.
 * @param unmodelled - What it reads that the walk does not model.
 * @returns The one refusal, or nothing where the view could be judged whole.
 */
function refusalOf(
  view: string,
  reachableBy: readonly string[],
  unmodelled: readonly UnmodelledRead[],
): readonly UnassessableView[] {
  if (unmodelled.length === 0) return [];
  return [{ view, reachableBy, unmodelled }];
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
 * Two kinds of view are passed over before any of that is asked, and both are
 * passed over because they can hand out nothing this could object to. One runs
 * with the rights of whoever queried it, so whatever withholds a relation from
 * that caller still applies through the view. The other is one no client role
 * may select from at all.
 *
 * A view that reads anything the walk cannot model is neither certified nor
 * called a leak; it is reported as un-assessable, naming the relation that
 * stopped it. Both halves of the answer fail the run.
 *
 * A view is counted as judged only once that whole classification is settled and
 * it survived it, so the two passed over above and any the sweep then refused
 * are all outside the count. A caller reporting a pass therefore states a figure
 * taken from the finished answer, which is the only kind that cannot claim more
 * of `public` than was really covered.
 *
 * @param db - The database to measure, built from the migrations.
 * @returns What was covered, the leaks and the refusals, each sorted by view.
 * @throws {Error} When the view graph loops.
 */
export async function whatIsReachableThroughAView(db: PGlite): Promise<ViewSweep> {
  const [invoker, reads, mayRead, known] = await Promise.all([
    invokerRights(db),
    directReads(db),
    selectable(db),
    tables(db),
  ]);

  const judged: string[] = [];
  const leaks: ViewLeak[] = [];
  const unassessable: UnassessableView[] = [];
  for (const [view, runsAsInvoker] of invoker) {
    const reachableBy = rolesThatReach(view, mayRead);
    if (runsAsInvoker || reachableBy.length === 0) continue;
    const sources = [view, ...viewsBehind(view, reads)];
    const refused = refusalOf(view, reachableBy, unmodelledFrom(sources, reads));
    leaks.push(...leakOf(view, tablesFrom(sources, reads), known, mayRead));
    if (refused.length === 0) judged.push(view);
    else unassessable.push(...refused);
  }
  return {
    views: sorted(invoker.keys()),
    judged: sorted(judged),
    leaks: byView(leaks),
    unassessable: byView(unassessable),
  };
}
