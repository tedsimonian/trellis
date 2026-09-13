import { sqlComment } from './prose.js';

import type { EnumSource } from './enum-source.js';

/**
 * Every Postgres enum type a migration has already shipped, in label order,
 * keyed by the type's name.
 *
 * `supabase/migrations/0001_enums.sql` is generated and rewritten in place
 * whenever the catalogue grows, so a project that recorded it as applied can
 * never receive a type or a value added afterwards. Nothing reported that: the
 * migration ledger says 0001 is applied on both sides, and `pnpm db:verify`
 * applies every migration to an empty database where 0001 is always current.
 *
 * This is the record that closes the hole. It says what the migrations have
 * actually put in front of a deployed database, so the generator can work out
 * what such a database is still missing and write the catch-up step itself.
 */
export type ShippedEnums = Readonly<Record<string, readonly string[]>>;

/** One label to add to a type that already exists, and the label it goes next to. */
export interface EnumAddition {
  readonly value: string;
  readonly side: 'BEFORE' | 'AFTER';
  readonly neighbour: string;
}

/** What one Postgres enum type needs before a deployed database matches the catalogue. */
export interface EnumCatchUp {
  readonly type: string;
  readonly summary: string;
  /** Every label, when no migration has created the type yet. Null when it exists. */
  readonly create: readonly string[] | null;
  readonly additions: readonly EnumAddition[];
}

/** What the catalogue is owed, and what the ledger will say once it is paid. */
export interface CatchUpPlan {
  readonly steps: readonly EnumCatchUp[];
  readonly ledger: ShippedEnums;
}

/** The labels a vocabulary declares, as Postgres will hold them. */
function declaredValues(source: EnumSource): readonly string[] {
  return source.values.map((entry) => String(entry.value));
}

/** Every vocabulary that reaches a column, keyed by the type name it reaches it as. */
function postgresSources(sources: readonly EnumSource[]): ReadonlyMap<string, EnumSource> {
  const byType = new Map<string, EnumSource>();
  for (const source of sources) {
    if (source.postgres_type !== null) byType.set(source.postgres_type, source);
  }
  return byType;
}

/**
 * Refuses a catalogue that has dropped a label some database already holds.
 *
 * Removing a label from a Postgres enum is not supported at all: it needs the
 * type rebuilt and every dependent column rewritten. A row already carrying the
 * label would be destroyed by that, so the generator stops rather than writing
 * a migration that would do it.
 *
 * @param type - The Postgres type name.
 * @param shipped - The labels the migrations have already shipped.
 * @param declared - The labels the catalogue declares now.
 * @throws {Error} Naming every label that went missing.
 */
function assertNothingRemoved(
  type: string,
  shipped: readonly string[],
  declared: readonly string[],
): void {
  const removed = shipped.filter((value) => !declared.includes(value));
  if (removed.length === 0) return;
  throw new Error(
    `${type}: the catalogue no longer declares ${removed.join(', ')}, which a migration has already shipped. Removing a Postgres enum label is not supported: it needs the type rebuilt and every dependent column rewritten. Put the label back, or write that migration by hand.`,
  );
}

/**
 * Refuses a catalogue that has moved a label some database already holds.
 *
 * A label's position is its sort order, so reordering two shipped labels would
 * make a fresh database and an upgraded one disagree about what `ORDER BY`
 * means. `ALTER TYPE ... ADD VALUE` can place a new label anywhere, and can
 * move nothing.
 *
 * @param type - The Postgres type name.
 * @param shipped - The labels the migrations have already shipped, in order.
 * @param declared - The labels the catalogue declares now, in order.
 * @throws {Error} Stating both orders.
 */
function assertNothingReordered(
  type: string,
  shipped: readonly string[],
  declared: readonly string[],
): void {
  const kept = declared.filter((value) => shipped.includes(value));
  if (JSON.stringify(kept) === JSON.stringify(shipped)) return;
  throw new Error(
    `${type}: the shipped labels have been reordered, from ${shipped.join(', ')} to ${kept.join(', ')}. A label's position is its sort order and no additive statement can move one. Put the order back, or write that migration by hand.`,
  );
}

/**
 * Where each new label goes, so an upgraded database ends with the label order
 * a fresh one gets from 0001.
 *
 * The walk is in catalogue order, so the label before a new one always exists
 * by the time that new one is added: it was either already shipped or added a
 * statement ago. Only the very first label in the list has nothing before it,
 * and it is anchored before the first label already shipped instead.
 *
 * @param shipped - The labels the migrations have already shipped, in order.
 * @param declared - The labels the catalogue declares now, in order.
 * @param firstShipped - The earliest shipped label, which is what a leading addition anchors on.
 * @returns One addition per label the catalogue has gained, in catalogue order.
 */
function additionsFor(
  shipped: readonly string[],
  declared: readonly string[],
  firstShipped: string,
): readonly EnumAddition[] {
  const present = new Set(shipped);
  const additions: EnumAddition[] = [];
  for (const [index, value] of declared.entries()) {
    if (present.has(value)) continue;
    const previous = declared[index - 1];
    additions.push(
      previous === undefined
        ? { value, side: 'BEFORE', neighbour: firstShipped }
        : { value, side: 'AFTER', neighbour: previous },
    );
    present.add(value);
  }
  return additions;
}

/**
 * What one vocabulary owes a deployed database, or null when it owes nothing.
 *
 * @param source - The vocabulary, already validated.
 * @param type - The Postgres type name it reaches a column as.
 * @param shipped - The labels the migrations have already shipped, or undefined for a new type.
 * @returns The step, or null when the deployed database is already current.
 * @throws {Error} When the change cannot be expressed additively.
 */
function catchUpFor(
  source: EnumSource,
  type: string,
  shipped: readonly string[] | undefined,
): EnumCatchUp | null {
  const declared = declaredValues(source);
  if (shipped === undefined) {
    return { type, summary: source.summary, create: declared, additions: [] };
  }

  assertNothingRemoved(type, shipped, declared);
  assertNothingReordered(type, shipped, declared);

  const [firstShipped] = shipped;
  if (firstShipped === undefined) {
    throw new Error(`${type}: the ledger records the type as shipped with no labels in it.`);
  }

  const additions = additionsFor(shipped, declared, firstShipped);
  if (additions.length === 0) return null;
  return { type, summary: source.summary, create: null, additions };
}

/**
 * Refuses a type that has left the catalogue, or that a vocabulary has renamed.
 *
 * A rename is a drop and a create, and the drop is the half that destroys data,
 * so it is refused for the same reason a removed label is.
 *
 * @param types - Every type name the catalogue reaches a column as.
 * @param shipped - The ledger.
 * @throws {Error} Naming every type the ledger holds and the catalogue does not.
 */
function assertNoTypeLost(types: ReadonlySet<string>, shipped: ShippedEnums): void {
  const lost = Object.keys(shipped).filter((type) => !types.has(type));
  if (lost.length === 0) return;
  throw new Error(
    `The catalogue no longer declares the Postgres type ${lost.join(', ')}, which a migration has already created. Dropping or renaming a type destroys every column that uses it. Put it back, or write that migration by hand.`,
  );
}

/**
 * Works out what a database that already applied the migrations is still owed.
 *
 * @param sources - Every vocabulary, already validated.
 * @param shipped - What the migrations have already put in front of a database.
 * @returns The steps to write, and the ledger to record once they are written.
 * @throws {Error} When a change cannot be expressed additively, naming the conflict.
 */
export function planCatchUp(sources: readonly EnumSource[], shipped: ShippedEnums): CatchUpPlan {
  const byType = postgresSources(sources);
  assertNoTypeLost(new Set(byType.keys()), shipped);

  const steps: EnumCatchUp[] = [];
  const ledger: Record<string, readonly string[]> = {};
  for (const [type, source] of byType) {
    const step = catchUpFor(source, type, shipped[type]);
    if (step !== null) steps.push(step);
    ledger[type] = declaredValues(source);
  }
  return { steps, ledger };
}

/** The `CREATE TYPE` a database that never saw the type at all still needs. */
function createTypeSql(step: EnumCatchUp, values: readonly string[]): string {
  const labels = values.map((value) => `      '${value}'`).join(',\n');
  return [
    sqlComment(step.summary),
    'DO $$',
    'BEGIN',
    `  IF to_regtype('${step.type}') IS NULL THEN`,
    `    CREATE TYPE ${step.type} AS ENUM (`,
    labels,
    '    );',
    '  END IF;',
    'END',
    '$$;',
  ].join('\n');
}

/** The `ALTER TYPE` statements a database that has the type but not the labels still needs. */
function addValuesSql(step: EnumCatchUp): string {
  const statements = step.additions.map(
    (addition) =>
      `ALTER TYPE ${step.type} ADD VALUE IF NOT EXISTS '${addition.value}' ${addition.side} '${addition.neighbour}';`,
  );
  return [sqlComment(step.summary), ...statements].join('\n');
}

/** One step of the catch-up, as the SQL that pays it. */
function stepSql(step: EnumCatchUp): string {
  if (step.create !== null) return createTypeSql(step, step.create);
  return addValuesSql(step);
}

/**
 * The header the catch-up migration carries, which is the whole explanation of
 * why the file exists.
 */
const MIGRATION_HEADER = [
  '-- GENERATED FILE. DO NOT EDIT.',
  '-- Source of truth: data/enums/*.yaml',
  '-- Written once by: pnpm enums:generate',
  '-- Adding a value is the extension procedure in docs/enum-extension.md,',
  '-- not an edit to this file.',
  '--',
  sqlComment(
    `This is the catch-up step for a database that applied 0001_enums.sql before
     these labels existed. 0001 is rewritten in place every time the catalogue
     grows, so a project that has already recorded it as applied can never
     receive a later type or label from it, and nothing reports that: the
     migration ledger reads as current on both sides.`,
  ),
  '--',
  sqlComment(
    `Every statement here is additive and idempotent. Nothing drops, renames or
     reorders a label, and a database built from the current 0001 already holds
     all of it, so this file does nothing there. Each new label states the
     neighbour it goes next to, so an upgraded database ends with the same label
     order a fresh one gets from 0001.`,
  ),
  '--',
  sqlComment(
    `Unlike the four artefacts the catalogue generates, this file is history and
     is never rewritten: the next addition writes the next numbered migration
     beside it.`,
  ),
].join('\n');

/**
 * Renders a catch-up plan as one migration.
 *
 * @param steps - The steps to write, which must not be empty.
 * @returns The SQL, ending in a newline.
 */
export function catchUpSql(steps: readonly EnumCatchUp[]): string {
  return [MIGRATION_HEADER, '', ...steps.map((step) => `${stepSql(step)}\n`)].join('\n');
}
