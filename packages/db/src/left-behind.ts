import type { PGlite } from '@electric-sql/pglite';

/**
 * What is really left of a gardener after their account is deleted, measured
 * rather than listed.
 *
 * The captain's ruling of 25 August 2026 is that deleting an account "removes
 * everything from the database... there should be nothing left existing, there
 * should be no way to restore it after". A probe that names fourteen tables and
 * counts them proves nothing about the fifteenth, and the fifteenth is exactly
 * what a migration six months from now adds. So nothing here names a table.
 *
 * Both readings are taken off the catalogue the migrations themselves built:
 *
 *   - **What has to go** is worked out by walking the foreign key graph out
 *     from the gardener's own profile row, following every edge except the ones
 *     the schema declares `ON DELETE SET NULL`. A cascade, a restrict and a bare
 *     reference all mean the child cannot outlive its parent; `SET NULL` is the
 *     schema saying in as many words that it can. The walk collects each reached
 *     row's own uuid identity, and after the purge every uuid column in `public`
 *     is asked whether it still holds one of them.
 *   - **What is allowed to outlive them** is every `SET NULL` edge that lands on
 *     one of the tables the walk reached, compared against a written allow list.
 *     That is the honest form of "`agent_runs` is the deliberate exception": the
 *     exception is one short list somebody had to type, and everything else is
 *     found rather than assumed.
 *
 * Single-column foreign keys throughout, which is what every constraint in
 * `supabase/migrations` is, so the joins below take `conkey[1]` and `confkey[1]`
 * rather than unnesting them in step.
 */

/** One foreign key, as the catalogue holds it. */
interface ForeignKeyEdge {
  /** The table holding the reference. */
  readonly child: string;
  /** The column holding it. */
  readonly childColumn: string;
  /** The table referred to. */
  readonly parent: string;
  /** The column referred to. */
  readonly parentColumn: string;
  /** True where the schema says the child row survives its parent's deletion. */
  readonly outlivesTheParent: boolean;
}

/** One column somewhere in `public` that could hold an identifier. */
export interface UuidColumn {
  readonly table: string;
  readonly column: string;
}

/** A place a gardener's identifier was still found after their account went. */
export interface LeftBehind extends UuidColumn {
  readonly rows: number;
}

/**
 * The `confdeltype` value Postgres records for `ON DELETE SET NULL`.
 *
 * The catalogue stores the rule as one character: `a` no action, `r` restrict,
 * `c` cascade, `n` set null, `d` set default. Only `n` is read here, because
 * only `n` describes a row that goes on existing once its owner has gone.
 */
const SET_NULL = 'n';

/** Every foreign key in `public`, with what it does when the parent goes. */
const FOREIGN_KEYS = `
  SELECT child.relname::text        AS child,
         child_column.attname::text AS child_column,
         parent.relname::text       AS parent,
         parent_column.attname::text AS parent_column,
         constraint_row.confdeltype::text AS on_delete
    FROM pg_constraint constraint_row
    JOIN pg_class child  ON child.oid  = constraint_row.conrelid
    JOIN pg_class parent ON parent.oid = constraint_row.confrelid
    JOIN pg_namespace space ON space.oid = child.relnamespace
    JOIN pg_attribute child_column
      ON child_column.attrelid = constraint_row.conrelid
     AND child_column.attnum   = constraint_row.conkey[1]
    JOIN pg_attribute parent_column
      ON parent_column.attrelid = constraint_row.confrelid
     AND parent_column.attnum   = constraint_row.confkey[1]
   WHERE constraint_row.contype = 'f'
     AND space.nspname = 'public';`;

/** Every uuid primary key column in `public`, which is how a row names itself. */
const IDENTITY_COLUMNS = `
  SELECT holder.relname::text AS table_name, key_column.attname::text AS column_name
    FROM pg_constraint constraint_row
    JOIN pg_class holder ON holder.oid = constraint_row.conrelid
    JOIN pg_namespace space ON space.oid = holder.relnamespace
    JOIN pg_attribute key_column
      ON key_column.attrelid = constraint_row.conrelid
     AND key_column.attnum = ANY (constraint_row.conkey)
    JOIN pg_type column_type ON column_type.oid = key_column.atttypid
   WHERE constraint_row.contype = 'p'
     AND space.nspname = 'public'
     AND column_type.typname = 'uuid';`;

/** Every uuid column in `public`, which is everywhere an identifier could hide. */
const UUID_COLUMNS = `
  SELECT holder.relname::text AS table_name, column_row.attname::text AS column_name
    FROM pg_class holder
    JOIN pg_namespace space ON space.oid = holder.relnamespace
    JOIN pg_attribute column_row
      ON column_row.attrelid = holder.oid
     AND column_row.attnum > 0
     AND NOT column_row.attisdropped
    JOIN pg_type column_type ON column_type.oid = column_row.atttypid
   WHERE space.nspname = 'public'
     AND holder.relkind = 'r'
     AND column_type.typname = 'uuid';`;

/**
 * Reads every foreign key the migrations declared.
 *
 * @param db - The probe database.
 * @returns One entry per foreign key in `public`.
 */
async function foreignKeys(db: PGlite): Promise<readonly ForeignKeyEdge[]> {
  const rows = await db.query<{
    child: string;
    child_column: string;
    parent: string;
    parent_column: string;
    on_delete: string;
  }>(FOREIGN_KEYS);
  return rows.rows.map((row) => ({
    child: row.child,
    childColumn: row.child_column,
    parent: row.parent,
    parentColumn: row.parent_column,
    outlivesTheParent: row.on_delete === SET_NULL,
  }));
}

/**
 * Reads one table-and-column list off the catalogue.
 *
 * @param db - The probe database.
 * @param sql - A query answering `table_name` and `column_name`.
 * @returns The columns it named.
 */
async function columnList(db: PGlite, sql: string): Promise<readonly UuidColumn[]> {
  const rows = await db.query<{ table_name: string; column_name: string }>(sql);
  return rows.rows.map((row) => ({ table: row.table_name, column: row.column_name }));
}

/** Every uuid column anywhere in `public`. */
async function uuidColumns(db: PGlite): Promise<readonly UuidColumn[]> {
  return columnList(db, UUID_COLUMNS);
}

/** Quotes a list of identifiers for an `IN` list, or `NULL` where there are none. */
function quoted(ids: readonly string[]): string {
  return ids.length === 0 ? 'NULL' : ids.map((id) => `'${id}'`).join(', ');
}

/**
 * The identifiers of every row reached in one step out from what is held so far.
 *
 * @param db - The probe database.
 * @param edge - The reference being followed.
 * @param parentIds - The parent identifiers already collected.
 * @param identity - The uuid primary key column of the child table, if it has one.
 * @returns The child rows' own identifiers.
 */
async function reachedThrough(
  db: PGlite,
  edge: ForeignKeyEdge,
  parentIds: readonly string[],
  identity: string,
): Promise<readonly string[]> {
  const rows = await db.query<{ id: string }>(
    `SELECT ${identity}::text AS id FROM ${edge.child}
      WHERE ${edge.childColumn} IN (${quoted(parentIds)}) AND ${identity} IS NOT NULL;`,
  );
  return rows.rows.map((row) => row.id);
}

/**
 * How many times a walk may go round before it is called a loop.
 *
 * The schema's own depth is six, from `profiles` to `planting_stage_events`,
 * and `tasks` referring to itself through `subject_task_id` is the one edge
 * that could send a walk round again. The ceiling is generous against that
 * depth and is here so a future self-reference cannot hang `pnpm db:verify`
 * instead of failing it.
 */
const MAX_WALK_ROUNDS = 32;

/** The refusal a walk that never settled raises, which means the graph loops. */
function didNotSettle(): Error {
  return new Error(
    `A walk out from a gardener's profile did not settle in ${String(MAX_WALK_ROUNDS)} rounds, so the foreign key graph holds a cycle.`,
  );
}

/** The uuid primary key of each table, where it has one. */
async function identityColumns(db: PGlite): Promise<ReadonlyMap<string, string>> {
  const columns = await columnList(db, IDENTITY_COLUMNS);
  const found = new Map<string, string>();
  for (const column of columns) {
    // A composite key whose uuid half is its parent's own identifier adds
    // nothing: that identifier is already held, and the pair names no row a
    // walk has not already reached. Taking the first is therefore enough.
    if (!found.has(column.table)) found.set(column.table, column.column);
  }
  return found;
}

/**
 * Every table a gardener's account carries away with it, read off the schema.
 *
 * A question about the graph rather than about any gardener's rows, so it
 * answers the same whether the seeded garden holds a diary entry or not. That
 * matters: what outlives an account is decided by the references the migrations
 * wrote, and a probe that read it off one garden's rows would go quiet the day
 * that garden stopped holding one of something.
 *
 * @param db - The probe database.
 * @returns The table names, `profiles` included.
 */
export async function tablesCarriedAway(db: PGlite): Promise<ReadonlySet<string>> {
  const edges = (await foreignKeys(db)).filter((edge) => !edge.outlivesTheParent);
  const carried = new Set<string>(['profiles']);
  for (let round = 0; round < MAX_WALK_ROUNDS; round += 1) {
    let grew = false;
    for (const edge of edges) {
      if (!carried.has(edge.parent) || carried.has(edge.child)) continue;
      carried.add(edge.child);
      grew = true;
    }
    if (!grew) return carried;
  }
  throw didNotSettle();
}

/**
 * Adds identifiers to what a table is known to hold.
 *
 * @param held - What each table is known to hold so far, changed in place.
 * @param table - The table these identifiers name rows of.
 * @param ids - The identifiers reached.
 * @returns True where at least one of them was not already held.
 */
function noteHolding(
  held: Map<string, Set<string>>,
  table: string,
  ids: readonly string[],
): boolean {
  const known = held.get(table) ?? new Set<string>();
  const before = known.size;
  for (const id of ids) known.add(id);
  held.set(table, known);
  return known.size !== before;
}

/**
 * Follows one reference one step out from what is already held.
 *
 * A reference whose parent nothing is held for reaches nothing, and one whose
 * child names its rows by something other than a uuid cannot be followed at all,
 * because there would be no identifier to carry on with.
 *
 * @param db - The probe database.
 * @param edge - The reference being followed.
 * @param held - What each table is known to hold so far, changed in place.
 * @param identities - Each table's own uuid primary key, where it has one.
 * @returns True where it reached a row that was not already held.
 */
async function followed(
  db: PGlite,
  edge: ForeignKeyEdge,
  held: Map<string, Set<string>>,
  identities: ReadonlyMap<string, string>,
): Promise<boolean> {
  const identity = identities.get(edge.child);
  const parentIds = [...(held.get(edge.parent) ?? [])];
  if (identity === undefined || parentIds.length === 0) return false;
  return noteHolding(held, edge.child, await reachedThrough(db, edge, parentIds, identity));
}

/**
 * Walks out from one gardener's profile row, collecting what cannot outlive it.
 *
 * Breadth first over the foreign key graph, following only the edges that carry
 * a child away with its parent. Each round asks every such edge whether it now
 * reaches rows it did not reach before, so a table three references deep is
 * found without anything here knowing it exists.
 *
 * @param db - The probe database, before the account is deleted.
 * @param profileId - The gardener whose rows are being collected.
 * @returns Every uuid naming one of their own rows.
 * @throws {Error} When the graph did not settle, which means it holds a cycle.
 */
export async function everythingUnder(db: PGlite, profileId: string): Promise<readonly string[]> {
  const edges = (await foreignKeys(db)).filter((edge) => !edge.outlivesTheParent);
  const identities = await identityColumns(db);
  const held = new Map<string, Set<string>>([['profiles', new Set([profileId])]]);

  for (let round = 0; round < MAX_WALK_ROUNDS; round += 1) {
    let grew = false;
    for (const edge of edges) {
      // Sequential by nature: each round has to see what the round before it
      // reached, or a table three references deep is never found.
      if (await followed(db, edge, held, identities)) grew = true;
    }
    if (!grew) return [...held.values()].flatMap((ids) => [...ids]);
  }
  throw didNotSettle();
}

/**
 * Asks every uuid column in `public` whether it still holds one of these
 * identifiers.
 *
 * @param db - The probe database, after the account is deleted.
 * @param ids - Everything the walk collected before it went.
 * @returns One entry per place something was found, empty where nothing was.
 */
export async function stillHolding(
  db: PGlite,
  ids: readonly string[],
): Promise<readonly LeftBehind[]> {
  if (ids.length === 0) return [];
  const columns = await uuidColumns(db);
  const found: LeftBehind[] = [];
  for (const column of columns) {
    const rows = await db.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM ${column.table} WHERE ${column.column} IN (${quoted(ids)});`,
    );
    const rowCount = Number(rows.rows[0]?.count ?? '0');
    if (rowCount > 0) found.push({ ...column, rows: rowCount });
  }
  return found;
}

/**
 * Every reference that lets a row go on existing once its gardener has gone.
 *
 * A `SET NULL` into something the account carries away, landing on a table the
 * account does not carry away. Both halves matter: an edge whose parent no
 * gardener owns says nothing about a deletion, and one whose child is itself
 * carried away by another reference is a column that is nulled on a row that is
 * then deleted anyway.
 *
 * @param db - The probe database.
 * @returns Each such reference, written `table.column`, sorted.
 */
export async function outlivingReferences(db: PGlite): Promise<readonly string[]> {
  const carried = await tablesCarriedAway(db);
  return (await foreignKeys(db))
    .filter(
      (edge) => edge.outlivesTheParent && carried.has(edge.parent) && !carried.has(edge.child),
    )
    .map((edge) => `${edge.child}.${edge.childColumn}`)
    .sort((left, right) => left.localeCompare(right));
}
