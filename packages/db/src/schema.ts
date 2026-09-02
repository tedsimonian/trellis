import { PGlite } from '@electric-sql/pglite';

import { loadAuthShim, loadMigrations } from './migrations.js';
import { runsWithInvokerRights } from './reachable-through-a-view.js';

/**
 * One question about a schema, and what a project lacking part of the answer means.
 *
 * Each question answers in one column called `fact`, one row per fact, and every
 * fact is a whole sentence rather than a set of columns. That is deliberate:
 * comparing two schemas then costs a set difference over strings, the difference
 * is already the line a person reads, and no driver's idea of how to hand back a
 * `name[]` or a `bool` can make two identical databases look different. That
 * last one is not hypothetical; it is what a first attempt at this comparison
 * did, and it reported all 65 enum types as drifted.
 */
export interface SchemaQuestion {
  /** How the report names this kind of fact. */
  readonly aspect: string;
  /**
   * Which of this question's missing facts no additive statement could close.
   *
   * Absent on every question a `CREATE`, an `ALTER` or a `GRANT` can answer,
   * which is all of them but one: the order of a Postgres enum's labels is its
   * sort order, and `ALTER TYPE ... ADD VALUE` places a new label anywhere and
   * moves nothing that is already there.
   *
   * Asked per fact rather than per question, because the same kind of fact is
   * closable or stuck depending on what else the project lacks, and a gate that
   * cannot be made green is a gate that gets ignored: putting a closable fact in
   * that bucket tells a reader to stop trying to fix the one thing they could.
   */
  readonly unrepairable?: UnrepairableFacts;
  /**
   * Whether a fact this question finds in addition takes something away.
   *
   * Absent on every question but one, and the exception is written down rather
   * than assumed. `compareSchemas` reports only what a project **lacks**,
   * because a hosted Supabase project holds hundreds of platform grants nobody
   * here wrote and listing them would drown the answer. That rule reads as
   * though everything a project holds in addition is harmless, and one kind of
   * fact is the opposite: row level security switched on where the migrations
   * do not state it takes a table away from every role that has no policy on
   * it, and a table in that state answers a signed-in reader with HTTP 200,
   * nought rows and no error. An extra restriction breaks an app exactly as
   * thoroughly as a missing object, and until this only one of the two was
   * visible here at all.
   *
   * It is reported and it does not fail a run, for the reason a difference no
   * additive statement could close does not: the platform's event trigger has
   * switched it on for tables the migrations say nothing about, so a project
   * that carries them is not repairable by anything this repository could
   * write, and a gate that cannot be made green is a gate that gets ignored.
   * What fails instead is `probeInertGrants` in `probes.ts`, which asks the
   * question a migration can answer: whether a grant has a policy behind it.
   */
  readonly extraFactsRestrict?: true;
  /** The question, answering in one text column called `fact`. */
  readonly sql: string;
}

/**
 * Which of one question's missing facts no migration could give a project.
 *
 * @param lacking - The facts this question states that the project does not hold.
 * @param lackingByAspect - What the project lacks of every aspect, so a rule can
 *   read another question's answer rather than asking the database again.
 * @returns The subset of `lacking` that is stuck.
 */
export type UnrepairableFacts = (
  lacking: readonly string[],
  lackingByAspect: ReadonlyMap<string, readonly string[]>,
) => readonly string[];

/**
 * The facts a database states, in the order the questions asked them.
 *
 * A plain array of aspect and facts rather than a map, because it is built once,
 * read once and never looked up by key.
 */
export type SchemaShape = readonly {
  readonly aspect: string;
  readonly facts: readonly string[];
}[];

/** One aspect of the schema, and the facts a project does not hold. */
export interface SchemaGap {
  readonly aspect: string;
  readonly lacking: readonly string[];
}

/** One aspect of the schema, and the restricting facts a project holds in addition. */
export interface SchemaExtra {
  readonly aspect: string;
  readonly extra: readonly string[];
}

/** How one project's schema stands against the schema the migrations produce. */
export interface SchemaComparison {
  /** How many facts the migrations stated in all, so a reader can size the answer. */
  readonly statedCount: number;
  /** Facts the migrations state and the project does not hold, where a migration could add them. */
  readonly behind: readonly SchemaGap[];
  /** The same, where no additive statement could add them. Reported, and not a failure. */
  readonly different: readonly SchemaGap[];
  /**
   * Facts the project holds that the migrations do not state, where holding one
   * takes something away. Reported, and not a failure. See `extraFactsRestrict`.
   */
  readonly restricting: readonly SchemaExtra[];
}

/**
 * Every Postgres enum label, one fact each.
 *
 * A missing label and a missing type both land here, which is what makes this
 * the question that catches a rewritten `0001_enums.sql`.
 */
const ENUM_LABELS = `
  select 'enum ' || t.typname || ' holds ' || e.enumlabel as fact
  from pg_type t
  join pg_enum e on e.enumtypid = t.oid
  join pg_namespace n on n.oid = t.typnamespace
  where n.nspname = 'public'
`;

/** How the enum order rule looks the labels up, so the two names cannot drift apart. */
const ENUM_LABEL_ASPECT = 'enum label';

/** The order those labels sit in, which is the order `ORDER BY` on the column reads. */
const ENUM_ORDER = `
  select 'enum ' || t.typname || ' in order: '
         || string_agg(e.enumlabel::text, ', ' order by e.enumsortorder) as fact
  from pg_type t
  join pg_enum e on e.enumtypid = t.oid
  join pg_namespace n on n.oid = t.typnamespace
  where n.nspname = 'public'
  group by t.typname
`;

/**
 * The enum type a fact of either enum question names, which both write second.
 *
 * Nothing else in the list opens with the word `enum`, so one reading serves
 * both questions and there is no second place for the wording to drift.
 */
const ENUM_TYPE_IN_FACT = /^enum (.+?) (?:holds|in order:) /;

/**
 * The enum type one fact is about.
 *
 * @param fact - One fact from either enum question.
 * @returns The type name, or nothing where the fact names no type.
 */
function enumTypeIn(fact: string): string | undefined {
  return ENUM_TYPE_IN_FACT.exec(fact)?.[1];
}

/**
 * Which enum orders no additive statement could put right.
 *
 * A project holding every label of a type in the wrong order is stuck with it
 * for ever, because `ALTER TYPE ... ADD VALUE` names the neighbour a new label
 * goes next to and can move nothing that is already there. `plant_archetype` on
 * the development project is that case: two labels were appended by hand on
 * 13 August 2026 where the catalogue places them in the middle.
 *
 * A type the project is missing a label of is the opposite case, and reporting
 * it the same way is what this rule exists to stop. `late_sowing_habit` does not
 * exist on that same project at all, so it lacks its order along with its four
 * labels, and `00325_types_added_to_0001_after_it_was_applied.sql` creates the
 * whole type in the catalogue's own order. Every enum type the repository ever
 * adds arrives the same way, so marking the aspect stuck as a whole would put
 * the ordinary case under the heading a reader is told to stop trying to fix.
 *
 * @param lacking - The order facts the project does not hold.
 * @param lackingByAspect - What the project lacks of every aspect.
 * @returns The orders that are stuck.
 */
const unrepairableEnumOrders: UnrepairableFacts = (lacking, lackingByAspect) => {
  const missingALabel = new Set(
    (lackingByAspect.get(ENUM_LABEL_ASPECT) ?? []).map((fact) => enumTypeIn(fact)),
  );
  return lacking.filter((fact) => !missingALabel.has(enumTypeIn(fact)));
};

/** Every table, view and sequence the migrations create. */
const RELATIONS = `
  select case c.relkind when 'v' then 'view ' when 'S' then 'sequence ' else 'table ' end
         || c.relname as fact
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'S')
`;

/**
 * Which views read their tables as whoever queried them.
 *
 * Stated only where `security_invoker` is on, never where it is off, for the
 * reason row level security is stated the same way below: this asks what the
 * migrations require rather than what they leave alone, and a hosted project
 * carrying a view of Supabase's own would otherwise be reported as behind.
 *
 * It is a question of its own rather than a line on `RELATIONS`, because the
 * two say different things. `RELATIONS` says the view exists, and a project can
 * hold every view the migrations create and still run each of them with owner
 * rights, which is precisely the state `0048_a_view_obeys_the_policies_under_it.sql`
 * found the hosted development project in. See
 * `packages/db/src/reachable-through-a-view.ts` for what that costs, and for the
 * one spelling of the predicate this composes rather than restates.
 */
const VIEW_RIGHTS = `
  select 'view ' || c.relname || ' runs with invoker rights' as fact
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('v', 'm')
    and ${runsWithInvokerRights('c')}
`;

/**
 * Which tables have row level security switched on.
 *
 * Stated only where it is on, never where it is off, because this asks what the
 * migrations require rather than what they leave alone. Supabase switches it on
 * for every new table through an event trigger of its own, so a hosted project
 * has it on for tables the migrations never mention; that project is not behind
 * the repository and must not be reported as though it were.
 *
 * It is the one question whose extra facts are reported as well, because this
 * is the one kind of fact a project holds in addition that takes something
 * away. `extraFactsRestrict` on `SchemaQuestion` holds the whole reasoning.
 */
const ROW_LEVEL_SECURITY = `
  select 'row level security is on for ' || c.relname as fact
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
`;

/** Every column, with its type, its nullability and its default. */
const COLUMNS = `
  select c.relname || '.' || a.attname || ' is ' || format_type(a.atttypid, a.atttypmod)
         || case when a.attnotnull then ', not null' else '' end
         || coalesce(', default ' || pg_get_expr(d.adbin, d.adrelid), '') as fact
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
  where n.nspname = 'public' and a.attnum > 0 and not a.attisdropped
    and c.relkind in ('r', 'p', 'v')
`;

/** Every check, unique, primary key and foreign key constraint, as Postgres writes it back. */
const CONSTRAINTS = `
  select 'constraint ' || con.conname || ' on ' || c.relname || ' is '
         || pg_get_constraintdef(con.oid) as fact
  from pg_constraint con
  join pg_class c on c.oid = con.conrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
`;

/** Every index, as Postgres writes it back. */
const INDEXES = `
  select 'index ' || indexname || ' on ' || tablename || ' is ' || indexdef as fact
  from pg_indexes
  where schemaname = 'public'
`;

/** Every function's signature, and the three things about it that change what it may do. */
const FUNCTIONS = `
  select 'function ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid)
         || ') returns ' || pg_get_function_result(p.oid)
         || case when p.prosecdef then ', security definer' else ', security invoker' end
         || case p.provolatile when 'i' then ', immutable' when 's' then ', stable'
                               else ', volatile' end
         || coalesce(', set ' || array_to_string(p.proconfig, ' and '), '') as fact
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
`;

/**
 * What each function's body is, as a digest of its source.
 *
 * A digest rather than the body, because a body runs to a hundred lines and the
 * report is a terminal. What it catches is a function edited on the hosted
 * project by hand, which a signature comparison cannot see at all: every
 * `SECURITY DEFINER` write path in this schema is a function body, so an edited
 * one is an edited rule about who may write what.
 */
const FUNCTION_BODIES = `
  select 'the body of ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid)
         || ') is the one that hashes to ' || md5(coalesce(p.prosrc, '')) as fact
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
`;

/** Every row level security policy, whole. */
const POLICIES = `
  select 'policy ' || policyname || ' on ' || tablename || ' for ' || cmd
         || ' to ' || array_to_string(roles, ', ')
         || case when permissive = 'PERMISSIVE' then '' else ', restrictive' end
         || coalesce(', using ' || qual, '')
         || coalesce(', with check ' || with_check, '') as fact
  from pg_policies
  where schemaname = 'public'
`;

/** Every trigger the migrations declare, as Postgres writes it back. */
const TRIGGERS = `
  select pg_get_triggerdef(t.oid) as fact
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and not t.tgisinternal
`;

/**
 * Every privilege on every table, view and sequence, one fact per privilege.
 *
 * `aclexplode` rather than `information_schema.role_table_grants`, because that
 * view shows only the grants the asking role is a member of, so the same
 * database answers it differently depending on who asks.
 *
 * A project that holds more than this states is not behind. Supabase grants
 * every privilege on every new table to `anon`, `authenticated` and
 * `service_role` through default privileges of its own, so a hosted project
 * holds hundreds of grants the migrations never wrote. That is a real thing to
 * know and it is not drift; docs/hosted-schema-drift.md says what was measured.
 */
const GRANTS = `
  select a.privilege_type || ' on ' || c.relname || ' to ' || coalesce(r.rolname, 'PUBLIC') as fact
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  cross join lateral aclexplode(
    coalesce(
      c.relacl,
      -- A relation with no access list of its own holds the default one, and a
      -- sequence's default is not a table's: reading both as 'r' hands a
      -- sequence the whole table privilege set, and a project whose sequences
      -- carry a real access list then reads as lacking six privileges apiece
      -- that no migration ever granted. Measured against the development
      -- project on 22 August 2026: 36 grant facts, all of them this.
      acldefault((case when c.relkind = 'S' then 's' else 'r' end)::"char", c.relowner)
    )
  ) a
  left join pg_roles r on r.oid = a.grantee
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'S')
`;

/** Every privilege on every function, which is how a signed-in client reaches a write path. */
const FUNCTION_GRANTS = `
  select a.privilege_type || ' on function ' || p.proname
         || '(' || pg_get_function_identity_arguments(p.oid) || ')'
         || ' to ' || coalesce(r.rolname, 'PUBLIC') as fact
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
  left join pg_roles r on r.oid = a.grantee
  where n.nspname = 'public'
`;

/**
 * Everything this repository knows how to ask a database about its own schema.
 *
 * The same questions are put to an in-process PostgreSQL with every migration
 * applied and to a hosted project, so the two answers are comparable by
 * construction. One list rather than two, for the reason `supabase-cli.ts` is
 * one module: a second copy is a second chance to ask two different questions
 * and call the difference drift.
 */
export const SCHEMA_QUESTIONS: readonly SchemaQuestion[] = [
  { aspect: ENUM_LABEL_ASPECT, sql: ENUM_LABELS },
  { aspect: 'enum label order', unrepairable: unrepairableEnumOrders, sql: ENUM_ORDER },
  { aspect: 'table, view and sequence', sql: RELATIONS },
  { aspect: 'view rights', sql: VIEW_RIGHTS },
  { aspect: 'row level security', extraFactsRestrict: true, sql: ROW_LEVEL_SECURITY },
  { aspect: 'column', sql: COLUMNS },
  { aspect: 'constraint', sql: CONSTRAINTS },
  { aspect: 'index', sql: INDEXES },
  { aspect: 'function', sql: FUNCTIONS },
  { aspect: 'function body', sql: FUNCTION_BODIES },
  { aspect: 'policy', sql: POLICIES },
  { aspect: 'trigger', sql: TRIGGERS },
  { aspect: 'grant', sql: GRANTS },
  { aspect: 'function grant', sql: FUNCTION_GRANTS },
];

/** One row of an answer, which is one fact. */
const factRow = (row: unknown): string => String((row as { fact: unknown }).fact);

/**
 * Reads one question's answer off any database that will run SQL.
 *
 * @param ask - Runs one statement and hands back its rows.
 * @returns Every fact that database states about this repository's schema.
 */
export async function readSchemaShape(
  ask: (sql: string) => Promise<readonly unknown[]>,
): Promise<SchemaShape> {
  const shape: { aspect: string; facts: readonly string[] }[] = [];
  for (const question of SCHEMA_QUESTIONS) {
    // One at a time rather than together: PGlite runs one statement at a time
    // anyway, and a hosted project is reached over one connection where a
    // failure has to name the question that caused it.
    const rows = await ask(question.sql);
    shape.push({ aspect: question.aspect, facts: rows.map((row) => factRow(row)) });
  }
  return shape;
}

/**
 * The schema this repository's migrations produce.
 *
 * Applied to an in-process PostgreSQL rather than described, because a
 * description of what a migration does is a second definition to keep in step
 * and the migrations themselves are the only honest answer. It is the same
 * database `pnpm db:verify` builds, with the same test-only `auth.uid()` shim in
 * front of it, because `current_profile_id()` will not compile without one.
 *
 * @returns Every fact the migrations state about the schema.
 * @throws {Error} When a migration cannot be read or will not apply.
 */
export async function readSchemaFromMigrations(): Promise<SchemaShape> {
  const database = new PGlite();
  try {
    await database.exec(await loadAuthShim());
    for (const migration of await loadMigrations()) await database.exec(migration.sql);
    return await readSchemaShape(async (sql) => (await database.query(sql)).rows);
  } finally {
    await database.close();
  }
}

/**
 * What one project lacks of what the migrations state, and what it restricts.
 *
 * Almost entirely what it lacks, and never what it holds in addition except for
 * the one kind of extra fact that takes something away. A hosted Supabase
 * project holds a great deal in addition, all of it the platform's own: every
 * privilege on every table granted to three roles by default privileges, and
 * hundreds of grants besides. None of that makes the project behind this
 * repository, and reporting it would turn the check into several hundred lines
 * that are true on the day it is written and true for ever after, which is
 * another way of saying nobody reads them.
 *
 * Row level security is the exception, and it is an exception on the strength of
 * a live defect rather than of a principle: switched on where the migrations do
 * not state it, it takes a table away from every role with no policy on it, and
 * that silence is what left `climate_cells` and `crops` unreadable to every
 * signed-in gardener. `extraFactsRestrict` on `SchemaQuestion` says the rest.
 *
 * @param stated - What the migrations produce.
 * @param held - What the project holds.
 * @returns The gaps, split by whether a migration could close them, and the
 *   restricting facts the project holds in addition.
 */
export function compareSchemas(stated: SchemaShape, held: SchemaShape): SchemaComparison {
  const lackingByAspect = lackingFacts(stated, held);
  const split = SCHEMA_QUESTIONS.map((question) => ({
    aspect: question.aspect,
    ...splitByRepair(question, lackingByAspect),
  }));
  return {
    statedCount: stated.reduce((total, answer) => total + answer.facts.length, 0),
    behind: split
      .filter((entry) => entry.closable.length > 0)
      .map((entry) => ({ aspect: entry.aspect, lacking: entry.closable })),
    different: split
      .filter((entry) => entry.stuck.length > 0)
      .map((entry) => ({ aspect: entry.aspect, lacking: entry.stuck })),
    restricting: restrictingFacts(stated, held),
  };
}

/**
 * What one project holds in addition, of the questions whose extras restrict.
 *
 * The mirror of `lackingFacts`: the same set difference taken the other way
 * round, over the one question that asks for it.
 *
 * @param stated - What the migrations produce.
 * @param held - What the project holds.
 * @returns The extra facts, keyed on the aspect that states them.
 */
function restrictingFacts(stated: SchemaShape, held: SchemaShape): readonly SchemaExtra[] {
  const statedByAspect = new Map(stated.map((answer) => [answer.aspect, new Set(answer.facts)]));
  return SCHEMA_QUESTIONS.filter((question) => question.extraFactsRestrict === true)
    .map((question) => {
      const facts = held.find((answer) => answer.aspect === question.aspect)?.facts ?? [];
      const there = statedByAspect.get(question.aspect) ?? new Set<string>();
      return { aspect: question.aspect, extra: facts.filter((fact) => !there.has(fact)) };
    })
    .filter((entry) => entry.extra.length > 0);
}

/**
 * What one project lacks of each aspect, before anything is said about repair.
 *
 * Every aspect is answered, including the ones with nothing missing, because a
 * repair rule reads another aspect's answer and an absent key and an empty
 * answer would then mean two different things.
 *
 * @param stated - What the migrations produce.
 * @param held - What the project holds.
 * @returns The missing facts, keyed on the aspect that states them.
 */
function lackingFacts(stated: SchemaShape, held: SchemaShape): Map<string, readonly string[]> {
  const heldByAspect = new Map(held.map((answer) => [answer.aspect, new Set(answer.facts)]));
  return new Map(
    SCHEMA_QUESTIONS.map((question) => {
      const facts = stated.find((answer) => answer.aspect === question.aspect)?.facts ?? [];
      const there = heldByAspect.get(question.aspect) ?? new Set<string>();
      return [question.aspect, facts.filter((fact) => !there.has(fact))];
    }),
  );
}

/**
 * One aspect's missing facts, split by whether a migration could close them.
 *
 * @param question - The question that states them.
 * @param lackingByAspect - What the project lacks of every aspect.
 * @returns The facts a migration could add, and the ones that are stuck.
 */
function splitByRepair(
  question: SchemaQuestion,
  lackingByAspect: ReadonlyMap<string, readonly string[]>,
): { readonly closable: readonly string[]; readonly stuck: readonly string[] } {
  const lacking = lackingByAspect.get(question.aspect) ?? [];
  const stuck = new Set(question.unrepairable?.(lacking, lackingByAspect) ?? []);
  return { closable: lacking.filter((fact) => !stuck.has(fact)), stuck: [...stuck] };
}

/**
 * Whether a project is missing something a migration would give it.
 *
 * The question a run fails on, and only that question. What a project holds of
 * the schema in all is `lackedFactCount`, and the two are different numbers
 * whenever a difference no additive statement could close is the only gap left.
 *
 * @param comparison - What the comparison found.
 * @returns True when the project lacks something the migrations state.
 */
export function isBehindTheSchema(comparison: SchemaComparison): boolean {
  return comparison.behind.length > 0;
}

/**
 * How many facts the migrations state that a project does not hold.
 *
 * Both halves of the comparison, because a fact no additive statement could add
 * is still a fact the project lacks. Reading `isBehindTheSchema` as the answer
 * to this question instead is how a report comes to say a schema holds every
 * fact the migrations state on the line above the fact it is missing, which is
 * the state the development project is in for good over `plant_archetype`.
 *
 * @param comparison - What the comparison found.
 * @returns The count over both halves.
 */
export function lackedFactCount(comparison: SchemaComparison): number {
  return [...comparison.behind, ...comparison.different].reduce(
    (total, gap) => total + gap.lacking.length,
    0,
  );
}
