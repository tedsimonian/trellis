import { types, type PGlite } from '@electric-sql/pglite';

import type { EngineClient } from '../supabase.js';

/**
 * Enough of PostgREST to run the engine's own readers against an in-process
 * PostgreSQL.
 *
 * The engine reaches the hosted database over PostgREST rather than over a
 * Postgres connection, so a test that wanted to prove a reader can read a row
 * had two choices: restate the reader's query in SQL, which proves the test
 * agrees with itself, or give the real reader something to talk to. This is the
 * second. `readSpaceState` runs unchanged against it, with its own select
 * lists, its own filters and its own Zod schemas at the boundary.
 *
 * It covers exactly the shapes the readers in this directory use and nothing
 * else: `select`, `eq`, `is`, `gte`, `in`, `order`, `limit`, and one embedded
 * resource.
 * Anything else raises rather than quietly returning the wrong rows, because a
 * helper that guessed would make a passing test mean nothing.
 */

/** One condition on a query, in the four operators the readers use. */
interface Condition {
  readonly column: string;
  readonly operator: 'IS' | '=' | '>=' | 'IN';
  readonly value: string | number | boolean | null | readonly string[];
}

/** Everything one request has been told before it is sent. */
interface Request {
  readonly table: string;
  columns: string;
  readonly conditions: Condition[];
  order: string | null;
  rows: number | null;
}

/** What a request answers with, which is the shape every Supabase response has. */
interface Answer {
  readonly data: unknown;
  readonly error: null;
}

/** A column list naming an embedded resource, such as `parent(a,b)`. */
const EMBEDDED = /^(?<table>[a-z_]+)\((?<columns>[a-z_,]+)\)$/u;

/**
 * How PostgREST joins an embedded resource, read off the foreign key.
 *
 * PostgREST derives the join from the constraint rather than from the request,
 * so this does too. Single-column keys only, which every key in this schema is.
 *
 * @param db - The database.
 * @param child - The embedded table.
 * @param parent - The table it is embedded in.
 * @returns The two column names the join is on.
 * @throws {Error} When no foreign key joins the two, which is a request
 *   PostgREST would itself refuse.
 */
async function joinOn(
  db: PGlite,
  child: string,
  parent: string,
): Promise<{ readonly child: string; readonly parent: string }> {
  const found = await db.query<{ child_column: string; parent_column: string }>(
    `SELECT
       (SELECT attname FROM pg_attribute WHERE attrelid = c.conrelid AND attnum = c.conkey[1])
         AS child_column,
       (SELECT attname FROM pg_attribute WHERE attrelid = c.confrelid AND attnum = c.confkey[1])
         AS parent_column
     FROM pg_constraint c
     WHERE c.contype = 'f'
       AND c.conrelid = '${child}'::regclass
       AND c.confrelid = '${parent}'::regclass`,
  );
  const row = found.rows[0];
  if (row === undefined) throw new Error(`No foreign key joins ${child} to ${parent}.`);
  return { child: row.child_column, parent: row.parent_column };
}

/** One embedded resource, as the correlated subquery that produces its array. */
async function embeddedSelect(db: PGlite, request: Request, column: string): Promise<string> {
  const match = EMBEDDED.exec(column);
  if (match?.groups === undefined) throw new Error(`Unsupported column list: ${column}`);
  const { table, columns } = match.groups;
  if (table === undefined || columns === undefined) throw new Error(`Unsupported: ${column}`);
  const key = await joinOn(db, table, request.table);
  const pairs = columns
    .split(',')
    .map((name) => `'${name}', e.${name}`)
    .join(', ');
  return (
    `coalesce((SELECT jsonb_agg(jsonb_build_object(${pairs})) FROM ${table} e ` +
    `WHERE e.${key.child} = ${request.table}.${key.parent}), '[]'::jsonb) AS ${table}`
  );
}

/** The whole select list, with any embedded resource expanded. */
async function selectList(db: PGlite, request: Request): Promise<string> {
  if (request.columns === '*') return '*';
  const parts = await Promise.all(
    request.columns
      .split(/,(?![^(]*\))/u)
      .map(async (column) =>
        column.includes('(') ? embeddedSelect(db, request, column) : `${request.table}.${column}`,
      ),
  );
  return parts.join(', ');
}

/**
 * One condition's right-hand side as SQL: NULL, a parenthesised list, or a
 * literal.
 *
 * A list is told from a scalar by `Array.isArray` rather than by "not a
 * string", because a reader in this directory may compare against a boolean or
 * a number as well: `readDigestSubscribers` filtered on `daily_digest_enabled`
 * with a real `true` until 11 September 2026, and reading that boolean as a
 * list is what made this helper throw `value.map is not a function` on the
 * first reader that used one. No reader compares against one today, and the
 * rule stays because it is a fact about what a condition may carry rather than
 * about which reader happens to carry one.
 *
 * Every scalar is quoted and left untyped, so Postgres coerces the literal to
 * whatever the column is. That is what makes `= 'true'` on a boolean column and
 * `= '5'` on an integer one both hold.
 */
function asSql(value: Condition['value']): string {
  if (value === null) return 'NULL';
  if (Array.isArray(value)) return `(${value.map((one) => `'${String(one)}'`).join(', ')})`;
  return `'${String(value)}'`;
}

/** The WHERE clause, or nothing where the request carries no condition. */
function whereClause(request: Request): string {
  if (request.conditions.length === 0) return '';
  const parts = request.conditions.map(
    (condition) =>
      `${request.table}.${condition.column} ${condition.operator} ${asSql(condition.value)}`,
  );
  return ` WHERE ${parts.join(' AND ')}`;
}

/**
 * A timestamp as PostgREST hands one over, which is an ISO 8601 string.
 *
 * PGlite parses a `timestamptz` into a `Date` and PostgREST does not, so a row
 * that went straight through would fail the engine's own schemas for a reason
 * the hosted database never produces.
 */
function asPostgrest(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      value instanceof Date ? value.toISOString() : value,
    ]),
  );
}

/**
 * A `date` as PostgREST hands one over, which is the day and nothing else.
 *
 * PGlite parses a `date` into a `Date` at midnight UTC, and `asPostgrest` above
 * would then render it as a whole instant. PostgREST sends `YYYY-MM-DD`, which
 * is what a garden day is and what every `date` schema in this package states,
 * so the parser is switched off for that one type rather than the instant being
 * trimmed afterwards: a value that is a day never becomes an instant at all.
 */
const DAY_STAYS_A_DAY = { [types.DATE]: (value: string): string => value };

/** Runs one request. */
async function run(db: PGlite, request: Request): Promise<Answer> {
  const order = request.order === null ? '' : ` ORDER BY ${request.table}.${request.order}`;
  const limit = request.rows === null ? '' : ` LIMIT ${String(request.rows)}`;
  const sql = `SELECT ${await selectList(db, request)} FROM ${request.table}${whereClause(request)}${order}${limit}`;
  const found = await db.query<Record<string, unknown>>(sql, [], { parsers: DAY_STAYS_A_DAY });
  return { data: found.rows.map(asPostgrest), error: null };
}

/** The chainable request the client hands back, which sends itself when awaited. */
function requestFor(db: PGlite, table: string): unknown {
  const request: Request = { table, columns: '*', conditions: [], order: null, rows: null };
  const builder = {
    select(columns: string): unknown {
      request.columns = columns;
      return builder;
    },
    eq(column: string, value: string | number | boolean): unknown {
      request.conditions.push({ column, operator: '=', value });
      return builder;
    },
    is(column: string, value: null): unknown {
      request.conditions.push({ column, operator: 'IS', value });
      return builder;
    },
    gte(column: string, value: string): unknown {
      request.conditions.push({ column, operator: '>=', value });
      return builder;
    },
    in(column: string, values: readonly string[]): unknown {
      request.conditions.push({ column, operator: 'IN', value: values });
      return builder;
    },
    order(column: string, options?: { readonly ascending?: boolean }): unknown {
      request.order = `${column} ${options?.ascending === false ? 'DESC' : 'ASC'}`;
      return builder;
    },
    limit(rows: number): unknown {
      request.rows = rows;
      return builder;
    },
    then<TResult>(
      resolve: (answer: Answer) => TResult,
      reject: (reason: unknown) => TResult,
    ): PromiseLike<TResult> {
      return run(db, request).then(resolve, reject);
    },
  };
  return builder;
}

/**
 * An engine client that reads from an in-process PostgreSQL.
 *
 * @param db - The database the migrations were applied to.
 * @returns A client the readers in this directory can be run against.
 */
export function clientOver(db: PGlite): EngineClient {
  return { from: (table: string) => requestFor(db, table) } as unknown as EngineClient;
}
