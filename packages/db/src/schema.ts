import { PGlite } from '@electric-sql/pglite';

import { loadAuthShim, loadMigrations } from './migrations.js';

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
   * Whether a migration could give a project a fact it lacks.
   *
   * True for everything a `CREATE`, an `ALTER` or a `GRANT` can add. False for
   * the order of a Postgres enum's labels, which is its sort order and which no
   * additive statement can move: `ALTER TYPE ... ADD VALUE` places a new label
   * anywhere and moves nothing that is already there. A project whose labels are
   * all present in a different order is reported and does not fail the run,
   * because a gate that cannot be made green is a gate that gets ignored.
   */
  readonly repairable: boolean;
  /** The question, answering in one text column called `fact`. */
  readonly sql: string;
}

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

/** How one project's schema stands against the schema the migrations produce. */
export interface SchemaComparison {
  /** How many facts the migrations stated in all, so a reader can size the answer. */
  readonly statedCount: number;
  /** Facts the migrations state and the project does not hold, where a migration could add them. */
  readonly behind: readonly SchemaGap[];
  /** The same, where no additive statement could add them. Reported, and not a failure. */
  readonly different: readonly SchemaGap[];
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

/** Every table, view and sequence the migrations create. */
const RELATIONS = `
  select case c.relkind when 'v' then 'view ' when 'S' then 'sequence ' else 'table ' end
         || c.relname as fact
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'S')
`;

/**
 * Which tables have row level security switched on.
 *
 * Stated only where it is on, never where it is off, because this asks what the
 * migrations require rather than what they leave alone. Supabase switches it on
 * for every new table through an event trigger of its own, so a hosted project
 * has it on for tables the migrations never mention; that project is not behind
 * the repository and must not be reported as though it were.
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
  { aspect: 'enum label', repairable: true, sql: ENUM_LABELS },
  { aspect: 'enum label order', repairable: false, sql: ENUM_ORDER },
  { aspect: 'table, view and sequence', repairable: true, sql: RELATIONS },
  { aspect: 'row level security', repairable: true, sql: ROW_LEVEL_SECURITY },
  { aspect: 'column', repairable: true, sql: COLUMNS },
  { aspect: 'constraint', repairable: true, sql: CONSTRAINTS },
  { aspect: 'index', repairable: true, sql: INDEXES },
  { aspect: 'function', repairable: true, sql: FUNCTIONS },
  { aspect: 'function body', repairable: true, sql: FUNCTION_BODIES },
  { aspect: 'policy', repairable: true, sql: POLICIES },
  { aspect: 'trigger', repairable: true, sql: TRIGGERS },
  { aspect: 'grant', repairable: true, sql: GRANTS },
  { aspect: 'function grant', repairable: true, sql: FUNCTION_GRANTS },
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
 * What one project lacks of what the migrations state.
 *
 * Only ever what it lacks, never what it holds in addition. A hosted Supabase
 * project holds a great deal in addition, all of it the platform's own: row
 * level security switched on by an event trigger, and every privilege on every
 * table granted to three roles by default privileges. None of that makes the
 * project behind this repository, and reporting it would turn the check into
 * several hundred lines that are true on the day it is written and true for ever
 * after, which is another way of saying nobody reads them.
 *
 * @param stated - What the migrations produce.
 * @param held - What the project holds.
 * @returns The gaps, split by whether a migration could close them.
 */
export function compareSchemas(stated: SchemaShape, held: SchemaShape): SchemaComparison {
  const heldByAspect = new Map(held.map((answer) => [answer.aspect, new Set(answer.facts)]));
  const gaps = SCHEMA_QUESTIONS.map((question) => {
    const facts = stated.find((answer) => answer.aspect === question.aspect)?.facts ?? [];
    const there = heldByAspect.get(question.aspect) ?? new Set<string>();
    return {
      question,
      gap: { aspect: question.aspect, lacking: facts.filter((f) => !there.has(f)) },
    };
  }).filter((entry) => entry.gap.lacking.length > 0);
  return {
    statedCount: stated.reduce((total, answer) => total + answer.facts.length, 0),
    behind: gaps.filter((entry) => entry.question.repairable).map((entry) => entry.gap),
    different: gaps.filter((entry) => !entry.question.repairable).map((entry) => entry.gap),
  };
}

/**
 * Whether a project is missing something a migration would give it.
 *
 * @param comparison - What the comparison found.
 * @returns True when the project lacks something the migrations state.
 */
export function isBehindTheSchema(comparison: SchemaComparison): boolean {
  return comparison.behind.length > 0;
}
