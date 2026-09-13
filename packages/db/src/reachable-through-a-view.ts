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
 * every probe over it stayed green; the schema comparison of the day reported
 * only what a hosted project *lacked* against the repository, and the
 * repository was the thing that was wrong. The defect is invisible from the table side as well: the policy on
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
 *     underneath both, and a view over a function is followed to the tables
 *     under that.
 *   - **Whether that matters** is whether the client could have read those
 *     tables for itself, which is one sentence with two arms: it holds no
 *     SELECT on the table at all, or the table has row level security on.
 *
 * **The second arm reads row level security being on as the table withholding
 * rows, and never asks whether a policy lets that role read them.** That is a
 * deliberate over-approximation, in the direction of naming a view too many
 * rather than one too few. Since
 * `0047_a_reference_table_every_signed_in_gardener_can_read.sql` six tables
 * carry row level security together with `FOR SELECT TO authenticated,
 * trellis_app USING (true)`, which are `crops`, `crop_stages`, `crop_problems`,
 * `crop_greenhouse_targets`, `crop_sources` and `climate_cells`, so
 * `authenticated` really can read every row of each of them for itself. An
 * owner-rights view over one of those is named here even though its reader
 * could have had the rows anyway. The remedy for such a view is
 * `security_invoker`, which is what its author should have written regardless,
 * and there is deliberately no allowlist to except it. Asking which policies
 * apply to which role is the one narrowing on this road that could make the
 * guard miss a real leak, and a guard that names an extra view is worth more
 * than one that misses one.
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
 * **A dependency that could carry rows is followed, and one whose reads cannot
 * be determined refuses the view that reaches it.** A rewrite rule and a
 * function body depend on more than the things they read: the type of a column,
 * the operator that compares two of them, the collation that operator uses.
 * None of those is a source of rows, so none of them is a read, and that is a
 * reading of what each dependency class *is* rather than a list of ones that are
 * excused. Two classes can carry rows and both are followed. A relation holds
 * them, and a function can go and fetch them; an operator is a function under
 * another name, so a dependency on one is followed to the function that
 * implements it. That is measured rather than assumed: a view over this
 * repository's own enum types records `pg_type`, `pg_operator` and
 * `pg_collation` dependencies beside its relations, so refusing every class but
 * two would refuse a view for the shape of a value it never reads.
 *
 * **A relation is modelled where it is a table or a view in `public`, and a
 * view reading anything else fails rather than passes.** The three readings
 * above are all scoped that way, so a relation in another schema, a foreign
 * table, a sequence and whatever the next catalogue entry turns out to be are
 * alike: this cannot say what they withhold, so it cannot say the view over them
 * hands out nothing.
 *
 * **A function is modelled where the catalogue recorded its body, and through
 * nothing else.** A SQL function written with a standard `BEGIN ATOMIC` body is
 * parsed at creation and its relations are recorded in `pg_depend`, so those
 * reads join the view's own and are judged exactly as a directly named table is,
 * and one whose recorded body names no relation is proved to read nothing. Every
 * other body the catalogue never parsed, so nothing anywhere records what it
 * reads and the view that calls it is refused by name.
 *
 * **A declared volatility is not a second way in, because Postgres never checks
 * one.** `IMMUTABLE` is documented as a promise that the function does no
 * database lookups, and it is the author's promise rather than the catalogue's
 * finding: measured on 1 September 2026 against PGlite 0.3.16, a `plpgsql`
 * function declared `IMMUTABLE` whose body reads a table is accepted, really
 * returns that table's rows, and comes back with no recorded body and no
 * dependency on any relation. Reading that declaration as a measurement would
 * certify the exact leak this module exists to find, in a module whose every
 * other reading is off the catalogue.
 *
 * "I cannot answer" is not "no", and a sweep that quietly treated it as one
 * would be back to the false assurance this whole module exists to remove. So
 * such a view is reported as un-assessable and fails the run, naming both the
 * view and the dependency that stopped it. That is one rule rather than one per
 * shape of gap, because two rules for one idea are two places for them to
 * disagree. There is deliberately no allowlist and no way to except a view from
 * it: nothing in the migrations reads anything unmodelled today, so nothing
 * needs an exception, and an exception mechanism is what eventually gets a wrong
 * entry added to make something pass.
 *
 * **A proven leak beats an unproven one**, so a view that both hands out a row
 * its reader could not have read and reads something this cannot model is
 * reported once, as a leak. The two answers are not equal: rows really being
 * handed out is a finding somebody has to act on, and nobody here knowing is a
 * request to go and look. Naming one view under both would report one problem as
 * two, and un-assessable is therefore the verdict only where nothing was proven.
 */

/** The one schema this sweeps, named once so the SQL and the reading agree. */
const SWEPT_SCHEMA = 'public';

/** Relation kinds the walk reads as a table, so it can ask what withholds them. */
const TABLE_KINDS: ReadonlySet<string> = new Set(['r', 'p']);

/** Relation kinds the walk follows, because each one reads something else. */
const VIEW_KINDS: ReadonlySet<string> = new Set(['v', 'm']);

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

/** Why a function this reaches cannot be followed to whatever it reads. */
const UNRECORDED_BODY =
  'the catalogue did not parse its body, so what it reads is recorded nowhere';

/**
 * Whether a view reads its tables as whoever queried it, as one SQL predicate.
 *
 * One predicate rather than two, because `pnpm db:verify` asks this question of
 * a database built from the migrations and `SCHEMA_QUESTIONS` in `schema.ts`
 * asks it as a schema fact, and a second copy is a second chance to ask two
 * different questions and call the difference drift. That is the reasoning `SCHEMA_QUESTIONS`
 * already states about being one list; this is the same argument one level
 * down, about the one predicate both of its readers turn on.
 *
 * **It reads the option's value as the boolean it is, never as a spelling of
 * one.** Postgres stores a boolean reloption roughly as the author wrote it, so
 * `security_invoker` comes back as `on`, `1` or `yes` as readily as `true`, and
 * matching one of those spellings answers false about a view that really does
 * run with invoker rights. Measured against PGlite 17.5 on 1 September 2026:
 * `= on`, `= 1` and `= yes` each store their own word, `= TRUE` and `= On` are
 * folded to lower case and no further, and `option_value::boolean` answers true
 * for every one of them and false for `off` and `false`.
 *
 * A view carrying no reloptions at all has none of this to read, which is a view
 * running with the rights of its owner rather than an unanswerable question, so
 * the absence is `false` here rather than null. Both readers were relying on
 * that: the sweep wrapped the call in its own `COALESCE` and the drift question
 * let a null fall out of its `WHERE`, which are two spellings of one answer that
 * belongs in the one predicate.
 *
 * @param alias - What the caller's own query calls its `pg_class` row.
 * @returns A boolean expression over that row.
 */
export function runsWithInvokerRights(alias: string): string {
  return `COALESCE(
    (SELECT invoker_option.option_value::boolean
       FROM pg_options_to_table(${alias}.reloptions) AS invoker_option
      WHERE invoker_option.option_name = 'security_invoker'),
    false
  )`;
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

/** One thing behind a view whose reads the walk has no way to determine. */
export interface UnmodelledDependency {
  /** The relation or function, named the way the report prints it. */
  readonly dependency: string;
  /** What stopped it being modelled, in the words the report prints. */
  readonly reason: string;
}

/**
 * A view a client can reach that depends on something the walk cannot model, so
 * the sweep cannot say what it hands out.
 *
 * Kept apart from `ViewLeak` rather than folded into it, because the two are
 * different claims: one says rows really are handed out, and this one says
 * nobody here knows. Both fail the run and a reader has to be able to tell
 * which they are looking at. A view that is both is a leak and only a leak,
 * because a proven answer beats an unproven one.
 */
export interface UnassessableView {
  /** The view's name in `public`. */
  readonly view: string;
  /** The client roles that may select from it, sorted. */
  readonly reachableBy: readonly string[];
  /** What it depends on that the walk cannot model, sorted. */
  readonly unmodelled: readonly UnmodelledDependency[];
}

/**
 * Why nothing was asked of a view, in the words the report prints.
 *
 * Both are reasons the view can hand out nothing this could object to, and they
 * are kept apart because they say different things about the schema: one is a
 * view written correctly, and the other is a view nobody outside the database
 * can reach at all.
 */
export type PassedOverReason = 'it runs with invoker rights' | 'no client role may select from it';

/**
 * A view the sweep asked nothing of, and why.
 *
 * It exists so the pass sentence can account for every view in `public` rather
 * than for the ones it happened to judge. `task_view` is exactly this case on
 * the current tree: `0048_a_view_obeys_the_policies_under_it.sql` made it run
 * with invoker rights, so it is passed over, and without this list a green run
 * read `judged 0 of 1 view in public` with nothing anywhere saying where the one
 * went. The numerator counted the views the sweep reached and the denominator
 * counted every view there is, which is the same overclaiming defect the message
 * has already been corrected for four times, told the other way round.
 */
export interface PassedOverView {
  /** The view's name in `public`. */
  readonly view: string;
  /** Why nothing was asked of it. */
  readonly reason: PassedOverReason;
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
  /** The views the sweep answered for, which excludes any it refused to certify. */
  readonly judged: readonly string[];
  /** Views that hand a client role rows it could not have read for itself. */
  readonly leaks: readonly ViewLeak[];
  /** Views the sweep refuses to certify because it cannot judge them whole. */
  readonly unassessable: readonly UnassessableView[];
  /** Views nothing was asked of, each carrying why, sorted. */
  readonly passedOver: readonly PassedOverView[];
  /**
   * The views it answered for anyway, because a proven leak beat a gap under
   * them, sorted.
   *
   * A leak is the verdict wherever one is proven, so such a view is absent from
   * `unassessable` however much of what it reads went unmodelled, and a sentence
   * counting that list alone would say nothing at all depends on anything this
   * cannot model while one demonstrably does. This is the rest of that
   * classification, and it is a second reading of views already in `judged`
   * rather than a bucket of its own.
   *
   * `judged`, `unassessable` and `passedOver` are the buckets, every view in
   * `views` lands in exactly one of them, and `reachedEveryView` is what holds
   * that rather than this sentence. So a message built from these counts can be
   * neither wider nor narrower than the answer.
   */
  readonly judgedWithSomethingUnmodelled: readonly string[];
}

/** Every view and materialised view in `public`, with whether it runs as its invoker. */
const VIEWS = `
  SELECT view_class.relname::text AS view_name,
         ${runsWithInvokerRights('view_class')} AS runs_as_invoker
    FROM pg_class view_class
    JOIN pg_namespace space ON space.oid = view_class.relnamespace
   WHERE space.nspname = '${SWEPT_SCHEMA}'
     AND view_class.relkind IN ('v', 'm');`;

/**
 * Every function in the database, with what the catalogue can say about its
 * reads.
 *
 * All of them rather than the ones a view happens to reach, because the reached
 * set is transitive and a function the walk arrives at with no facts behind it
 * would be a hole of exactly the kind this exists to close. It costs one query
 * of about three thousand rows, measured at 48 ms against PGlite 0.3.16 on
 * 1 September 2026.
 *
 * `body_is_recorded` is the parse, and it is the whole of what is asked: a SQL
 * function written with a standard `BEGIN ATOMIC` body is parsed at creation and
 * its own dependencies are therefore what it reads. A function without one is a
 * body the catalogue never parsed, and the walk refuses the view that reaches
 * it. Nothing here reads `provolatile`, because a volatility marker is what the
 * author declared rather than what Postgres found.
 */
const FUNCTIONS = `
  SELECT fn.oid::text AS function_id,
         space.nspname::text || '.' || fn.proname::text
           || '(' || pg_get_function_identity_arguments(fn.oid) || ')' AS function_name,
         (fn.prosqlbody IS NOT NULL) AS body_is_recorded
    FROM pg_proc fn
    JOIN pg_namespace space ON space.oid = fn.pronamespace;`;

/**
 * Every dependency of a view's rewrite rule and of a function's recorded body,
 * whatever and wherever it is.
 *
 * A view's body is a rewrite rule, and the rule depends on each relation it
 * names and each function it calls, so the catalogue already holds this and
 * nothing has to parse SQL to find it. A function whose body the catalogue
 * parsed carries the same edges on its own row, which is how a function-borne
 * read is followed to the table under it.
 *
 * Nothing is filtered out by schema or by kind here, and that is the whole
 * point: what this cannot model still has to be seen, or the sweep certifies a
 * view whose tables it never looked at. Deciding which dependencies are reads,
 * and which of those are modelled, is done on the answers rather than in the
 * question.
 *
 * `source_relation` carries the view's own identity so the rule's dependency on
 * the view it belongs to can be dropped; a function has no such self-reference,
 * so it carries an oid no relation can hold.
 */
const DEPENDENCIES = `
  SELECT 'view'::text AS source_kind,
         view_class.relname::text AS source_id,
         view_class.oid AS source_relation,
         dependency.refclassid AS reference_class,
         dependency.refobjid AS reference_id
    FROM pg_depend dependency
    JOIN pg_rewrite rule
      ON rule.oid = dependency.objid
     AND dependency.classid = 'pg_rewrite'::regclass
    JOIN pg_class view_class ON view_class.oid = rule.ev_class
    JOIN pg_namespace view_space ON view_space.oid = view_class.relnamespace
   WHERE view_class.relkind IN ('v', 'm')
     AND view_space.nspname = '${SWEPT_SCHEMA}'
   UNION ALL
  SELECT 'function'::text,
         dependency.objid::text,
         0::oid,
         dependency.refclassid,
         dependency.refobjid
    FROM pg_depend dependency
   WHERE dependency.classid = 'pg_proc'::regclass`;

/** Every relation a view or a parsed function body names, whatever and wherever it is. */
const RELATION_READS = `
  WITH named AS (${DEPENDENCIES})
  SELECT DISTINCT named.source_kind,
                  named.source_id,
                  read_space.nspname::text AS read_schema,
                  read_class.relname::text AS read_name,
                  read_class.relkind::text AS read_kind
    FROM named
    JOIN pg_class read_class
      ON read_class.oid = named.reference_id
     AND named.reference_class = 'pg_class'::regclass
    JOIN pg_namespace read_space ON read_space.oid = read_class.relnamespace
   WHERE named.source_relation <> read_class.oid;`;

/**
 * Every function a view or a parsed function body calls.
 *
 * An operator is followed to the function that implements it, because an
 * operator is a function under another name and a dependency on one is a call
 * of the other. Its selectivity estimators are deliberately not followed: those
 * are asked for a number during planning and never see a row of user data.
 */
const FUNCTION_CALLS = `
  WITH named AS (${DEPENDENCIES})
  SELECT DISTINCT named.source_kind, named.source_id, named.reference_id::text AS called_id
    FROM named
   WHERE named.reference_class = 'pg_proc'::regclass
   UNION
  SELECT DISTINCT named.source_kind, named.source_id, operator.oprcode::oid::text
    FROM named
    JOIN pg_operator operator
      ON operator.oid = named.reference_id
     AND named.reference_class = 'pg_operator'::regclass;`;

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

/** Where the walk stands: a view in `public`, or a function anywhere. */
type SourceKind = 'view' | 'function';

/** One row of `RELATION_READS`, before it is sorted into what the walk can do with it. */
interface RelationReadRow {
  readonly source_kind: SourceKind;
  readonly source_id: string;
  readonly read_schema: string;
  readonly read_name: string;
  readonly read_kind: string;
}

/** One row of `FUNCTION_CALLS`, before the called function's own facts are read. */
interface CallRow {
  readonly source_kind: SourceKind;
  readonly source_id: string;
  readonly called_id: string;
}

/** One function, and what the catalogue can say about what it reads. */
interface FunctionFacts {
  /** How the refusal names it, schema-qualified and with its argument types. */
  readonly name: string;
  /** Whether the catalogue parsed its body, so its own dependencies are its reads. */
  readonly bodyIsRecorded: boolean;
}

/** What one view or function depends on, sorted into what the walk can do with each. */
interface DirectReads {
  /** Views and functions it reaches, as walk keys, which the walk follows. */
  readonly sources: string[];
  /** Tables in `public` it names, which the walk judges. */
  readonly tables: string[];
  /** What it depends on that the walk cannot model at all. */
  readonly unmodelled: UnmodelledDependency[];
}

/** What a source that reads nothing depends on, so a lookup never has to answer null. */
const NOTHING_READ: DirectReads = { sources: [], tables: [], unmodelled: [] };

/**
 * What one answer of the sweep says about a single view.
 *
 * Every list the sweep publishes is spread from one of these, so a branch added
 * to `verdictFor` has to say what it puts in each and cannot leave a view out of
 * a count some sentence is later derived from.
 */
interface ViewVerdict {
  /** The view, where the sweep answered for it, and nothing where it refused. */
  readonly judged: readonly string[];
  /** The one leak, where rows really are handed out. */
  readonly leaks: readonly ViewLeak[];
  /** The one refusal, where nothing was proven and something could not be modelled. */
  readonly unassessable: readonly UnassessableView[];
  /** The view, where it was answered for over a gap the leak outranked. */
  readonly judgedWithSomethingUnmodelled: readonly string[];
}

/**
 * What the walk calls one view or one function, so the two can share a map.
 *
 * A view is keyed by its name, which is unique inside the one schema this
 * sweeps, and a function by the oid the catalogue keys it on, because a
 * function can live in any schema and be overloaded within one.
 *
 * @param kind - Which of the two it is.
 * @param id - The view's name, or the function's oid.
 * @returns The key both the walk and the reads map use.
 */
function sourceKey(kind: SourceKind, id: string): string {
  return `${kind} ${id}`;
}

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
  if (TABLE_KINDS.has(kind) || VIEW_KINDS.has(kind)) return null;
  return `it is ${KIND_NAMES.get(kind) ?? `a relation of kind ${kind}`}`;
}

/** Files one relation under whichever of the three the walk can do with it. */
function placeRelation(row: RelationReadRow, into: DirectReads): void {
  const reason = unmodelledReason(row.read_schema, row.read_kind);
  if (reason !== null) {
    into.unmodelled.push({ dependency: `${row.read_schema}.${row.read_name}`, reason });
    return;
  }
  if (TABLE_KINDS.has(row.read_kind)) into.tables.push(row.read_name);
  else into.sources.push(sourceKey('view', row.read_name));
}

/**
 * What the catalogue says about one function, or that it says nothing at all.
 *
 * A function the catalogue holds no row for cannot be reached today, because
 * every function in the database is read. It answers as one whose body was
 * never parsed rather than being skipped, because a source the walk cannot
 * name is exactly the silence this refuses.
 *
 * @param functions - Every function, keyed by oid.
 * @param id - The oid the call named.
 * @returns The facts, or the safe answer that nothing is known.
 */
function factsFor(functions: ReadonlyMap<string, FunctionFacts>, id: string): FunctionFacts {
  return (
    functions.get(id) ?? {
      name: `the function with oid ${id}`,
      bodyIsRecorded: false,
    }
  );
}

/** Files one call under whichever of the two the walk can do with it. */
function placeCall(id: string, facts: FunctionFacts, into: DirectReads): void {
  if (facts.bodyIsRecorded) into.sources.push(sourceKey('function', id));
  else into.unmodelled.push({ dependency: facts.name, reason: UNRECORDED_BODY });
}

/** Reads whether each view runs with the rights of whoever queried it. */
async function invokerRights(db: PGlite): Promise<ReadonlyMap<string, boolean>> {
  const rows = await db.query<{ view_name: string; runs_as_invoker: boolean }>(VIEWS);
  return new Map(rows.rows.map((row) => [row.view_name, row.runs_as_invoker]));
}

/** Reads what the catalogue can say about every function's reads. */
async function functionFacts(db: PGlite): Promise<ReadonlyMap<string, FunctionFacts>> {
  const rows = await db.query<{
    function_id: string;
    function_name: string;
    body_is_recorded: boolean;
  }>(FUNCTIONS);
  return new Map(
    rows.rows.map((row) => [
      row.function_id,
      { name: row.function_name, bodyIsRecorded: row.body_is_recorded },
    ]),
  );
}

/** The entry one row of the catalogue files itself under, made where it is missing. */
function entryFor(reads: Map<string, DirectReads>, row: RelationReadRow | CallRow): DirectReads {
  const key = sourceKey(row.source_kind, row.source_id);
  const named = reads.get(key) ?? { sources: [], tables: [], unmodelled: [] };
  reads.set(key, named);
  return named;
}

/** Reads what each view and each function names directly, one step out. */
async function directReads(db: PGlite): Promise<ReadonlyMap<string, DirectReads>> {
  const [relations, calls, functions] = await Promise.all([
    db.query<RelationReadRow>(RELATION_READS),
    db.query<CallRow>(FUNCTION_CALLS),
    functionFacts(db),
  ]);
  const reads = new Map<string, DirectReads>();
  for (const row of relations.rows) placeRelation(row, entryFor(reads, row));
  for (const row of calls.rows)
    placeCall(row.called_id, factsFor(functions, row.called_id), entryFor(reads, row));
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

/** What one source depends on, or nothing where it depends on nothing. */
function readsOf(reads: ReadonlyMap<string, DirectReads>, key: string): DirectReads {
  return reads.get(key) ?? NOTHING_READ;
}

/**
 * Everything one view reaches, so a view over a view is followed to whatever is
 * under both and a view over a function to whatever that function reads.
 *
 * @param view - The view to walk out from.
 * @param reads - What each view and function names directly.
 * @returns Every source it reaches at any depth, itself included.
 * @throws {Error} When the walk did not settle, which means the graph loops.
 */
function sourcesBehind(view: string, reads: ReadonlyMap<string, DirectReads>): readonly string[] {
  const reached = new Set<string>([sourceKey('view', view)]);
  for (let round = 0; round < MAX_WALK_ROUNDS; round += 1) {
    let grew = false;
    for (const key of [...reached]) {
      for (const deeper of readsOf(reads, key).sources) {
        if (reached.has(deeper)) continue;
        reached.add(deeper);
        grew = true;
      }
    }
    if (!grew) return [...reached];
  }
  throw new Error(
    `A walk out from the view ${view} did not settle in ${String(MAX_WALK_ROUNDS)} rounds, so something in public reads itself.`,
  );
}

/** Every table in `public` a run of sources reads between them. */
function tablesFrom(
  sources: readonly string[],
  reads: ReadonlyMap<string, DirectReads>,
): ReadonlySet<string> {
  const behind = new Set<string>();
  for (const source of sources)
    for (const table of readsOf(reads, source).tables) behind.add(table);
  return behind;
}

/** Everything a run of sources depends on between them that the walk cannot model. */
function unmodelledFrom(
  sources: readonly string[],
  reads: ReadonlyMap<string, DirectReads>,
): readonly UnmodelledDependency[] {
  const named = new Map<string, UnmodelledDependency>();
  for (const source of sources)
    for (const read of readsOf(reads, source).unmodelled) named.set(read.dependency, read);
  return [...named.values()].sort((left, right) => left.dependency.localeCompare(right.dependency));
}

/**
 * Why one table's rows are read here as not being this role's to read.
 *
 * `row level security` is stated on the table having it switched on, without
 * asking whether a policy lets this role read the rows anyway. So the reason is
 * exact for a table no policy admits the role to and over-states one where a
 * permissive policy applies, which the six reference tables `0047` added are.
 * The module docblock says why that direction is the deliberate one.
 *
 * @param guarded - Whether the table has row level security on.
 * @param maySelect - Whether the role holds SELECT on the table itself.
 * @returns Both arms where both held, empty where the role holds it outright.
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
 * Which client roles one view hands rows they could not have read themselves.
 *
 * @param view - The view being judged.
 * @param behind - Every table in `public` it reads, at any depth.
 * @param known - Every table in `public`, with whether it is guarded.
 * @param mayRead - What each client role may select for itself.
 * @returns One entry per role it leaks to, empty where it leaks to nobody.
 */
function reachesOf(
  view: string,
  behind: ReadonlySet<string>,
  known: ReadonlyMap<string, boolean>,
  mayRead: ReadonlyMap<string, ReadonlySet<string>>,
): readonly ViewReach[] {
  const reaches: ViewReach[] = [];
  for (const [role, maySelect] of mayRead) {
    if (!maySelect.has(view)) continue;
    const withheld = withheldFrom(behind, known, maySelect);
    if (withheld.length > 0) reaches.push({ role, withheld });
  }
  return reaches;
}

/**
 * Every name the sweep's three buckets fail to account for exactly once.
 *
 * There are three ways to fail, and each says something different about what
 * went wrong, so each is named rather than counted. A run where all three are
 * empty is a run whose buckets partition `views`.
 */
export interface UnaccountedViews {
  /** Views in `public` that no bucket holds, sorted. */
  readonly inNoList: readonly string[];
  /** Views more than one bucket holds, or one bucket holds twice, sorted. */
  readonly inMoreThanOneList: readonly string[];
  /** Names a bucket holds that the sweep never listed as a view, sorted. */
  readonly countedButNeverSwept: readonly string[];
}

/**
 * Which views the sweep's three buckets fail to account for exactly once.
 *
 * `judged`, `unassessable` and `passedOver` are those buckets, and this is the
 * arithmetic over them, kept as a function rather than as a sentence in a
 * docblock because a sentence is what has already stopped being true five times
 * as the sweep moved underneath it. `judgedWithSomethingUnmodelled` is
 * deliberately not one of the three: it is a second reading of views already in
 * `judged`, so counting it here would count those twice.
 *
 * The names travel rather than a count, because `everyViewLandedInOneList` in
 * `probes.ts` reports this on the real run and "the partition broke" with no
 * name sends the next reader back into the walk with nothing to go on.
 *
 * @param sweep - A finished sweep.
 * @returns The names each bucket lost, gained or duplicated, each sorted.
 */
export function viewsUnaccountedFor(sweep: ViewSweep): UnaccountedViews {
  const counted = [
    ...sweep.judged,
    ...sweep.unassessable.map((refused) => refused.view),
    ...sweep.passedOver.map((skipped) => skipped.view),
  ];
  const swept = new Set(sweep.views);
  const held = new Set(counted);
  const twice = counted.filter((view, at) => counted.indexOf(view) !== at);
  return {
    inNoList: sorted(sweep.views.filter((view) => !held.has(view))),
    inMoreThanOneList: sorted(new Set(twice)),
    countedButNeverSwept: sorted(new Set(counted.filter((view) => !swept.has(view)))),
  };
}

/**
 * Whether the sweep put every view in `public` into exactly one bucket.
 *
 * It is `viewsUnaccountedFor` read as a yes or no, so there is one definition of
 * the question rather than two. A caller states a figure per bucket, and
 * `everyViewLandedInOneList` in `probes.ts` is the one that does it on the real
 * run, so a run where this is false is a run whose pass sentence has views on
 * neither side of it, which is the overclaiming defect stated the other way
 * round.
 *
 * @param sweep - A finished sweep.
 * @returns Whether the three buckets account for every view exactly once.
 */
export function reachedEveryView(sweep: ViewSweep): boolean {
  const missed = viewsUnaccountedFor(sweep);
  return [missed.inNoList, missed.inMoreThanOneList, missed.countedButNeverSwept].every(
    (names) => names.length === 0,
  );
}

/**
 * Why the sweep asks nothing of a view, or null where it has to ask.
 *
 * Both answers are a view that can hand out nothing this could object to. One
 * runs with the rights of whoever queried it, so whatever withholds a relation
 * from that caller still applies through the view. The other is one no client
 * role may select from at all, so no client reaches it to be handed anything.
 *
 * The reason travels rather than being dropped, because the pass sentence has to
 * account for every view in `public` and a view counted in the denominator and
 * nowhere in the numerator is a figure a reader cannot close.
 *
 * @param runsAsInvoker - Whether the view reads its tables as whoever queried it.
 * @param reachableBy - The client roles that may select from it.
 * @returns Why it is passed over, or null where it must be judged.
 */
function passedOverBecause(
  runsAsInvoker: boolean,
  reachableBy: readonly string[],
): PassedOverReason | null {
  if (runsAsInvoker) return 'it runs with invoker rights';
  if (reachableBy.length === 0) return 'no client role may select from it';
  return null;
}

/**
 * Which of the three answers one view earns, given both readings of it.
 *
 * A proven leak wins, so a view that hands out rows and also depends on
 * something this cannot model is reported once and as a leak, and it is counted
 * among the views the sweep answered for. Un-assessable is the verdict only
 * where nothing was proven, because "rows are being handed out" is a finding to
 * act on and "nobody here knows" is a request to look, and reporting one view
 * under both would say there were two problems.
 *
 * @param view - The view being judged.
 * @param reaches - The client roles it hands rows they could not have read.
 * @param reachableBy - The client roles that may select from it.
 * @param unmodelled - What it depends on that the walk cannot model.
 * @returns Which of the sweep's three lists it belongs in.
 */
function verdictFor(
  view: string,
  reaches: readonly ViewReach[],
  reachableBy: readonly string[],
  unmodelled: readonly UnmodelledDependency[],
): ViewVerdict {
  const overAGap = unmodelled.length > 0 ? [view] : [];
  if (reaches.length > 0)
    return {
      judged: [view],
      leaks: [{ view, reaches }],
      unassessable: [],
      judgedWithSomethingUnmodelled: overAGap,
    };
  if (unmodelled.length > 0)
    return {
      judged: [],
      leaks: [],
      unassessable: [{ view, reachableBy, unmodelled }],
      judgedWithSomethingUnmodelled: [],
    };
  return { judged: [view], leaks: [], unassessable: [], judgedWithSomethingUnmodelled: [] };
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
 * may select from at all. Each is recorded in `passedOver` carrying which of the
 * two it was, rather than being dropped, so a caller's own sentence can account
 * for every view in `public` instead of only for the ones it had to judge.
 *
 * A view the sweep could not prove anything about, because it depends on
 * something the walk cannot model, is reported as un-assessable rather than
 * certified, naming what stopped it. A view it could prove a leak about is a
 * leak whatever else it also could not model, and is recorded in
 * `judgedWithSomethingUnmodelled` as well, so the gap it was answered for over is
 * still part of the finished classification rather than being lost to the leak.
 * Both halves of the answer fail the run.
 *
 * A view is counted as judged only once that whole classification is settled and
 * the sweep answered for it, so the ones passed over and any it refused are
 * outside that count and inside their own. A caller reporting a pass therefore
 * states a figure taken from the finished answer, which is the only kind that
 * cannot claim more of `public` than was really covered.
 *
 * `judged`, `unassessable` and `passedOver` partition `views`, and
 * `reachedEveryView` is what says so, so a sentence built from those three
 * counts leaves no view unaccounted for in either direction.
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
  const passedOver: PassedOverView[] = [];
  const overAGap: string[] = [];
  for (const [view, runsAsInvoker] of invoker) {
    const reachableBy = rolesThatReach(view, mayRead);
    const skipped = passedOverBecause(runsAsInvoker, reachableBy);
    if (skipped !== null) {
      passedOver.push({ view, reason: skipped });
      continue;
    }
    const sources = sourcesBehind(view, reads);
    const reaches = reachesOf(view, tablesFrom(sources, reads), known, mayRead);
    const verdict = verdictFor(view, reaches, reachableBy, unmodelledFrom(sources, reads));
    judged.push(...verdict.judged);
    leaks.push(...verdict.leaks);
    unassessable.push(...verdict.unassessable);
    overAGap.push(...verdict.judgedWithSomethingUnmodelled);
  }
  return {
    views: sorted(invoker.keys()),
    judged: sorted(judged),
    leaks: byView(leaks),
    unassessable: byView(unassessable),
    passedOver: byView(passedOver),
    judgedWithSomethingUnmodelled: sorted(overAGap),
  };
}
