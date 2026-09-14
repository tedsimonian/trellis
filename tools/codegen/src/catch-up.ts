import { sqlComment } from './prose.js';

import type { EnumSource } from './enum-source.js';

/** Supabase never re-applies a migration it has already recorded, so a rewritten 0001_enums.sql never reaches a database that has it. */
export type ShippedEnums = Readonly<Record<string, readonly string[]>>;

export interface EnumAddition {
  readonly value: string;
  readonly side: 'BEFORE' | 'AFTER';
  readonly neighbour: string;
}

export interface EnumCatchUp {
  readonly type: string;
  readonly summary: string;
  /** Every label, when no migration has created the type yet. Null when it exists. */
  readonly create: readonly string[] | null;
  readonly additions: readonly EnumAddition[];
}

export interface CatchUpPlan {
  readonly steps: readonly EnumCatchUp[];
  readonly ledger: ShippedEnums;
}

function declaredValues(source: EnumSource): readonly string[] {
  return source.values.map((entry) => String(entry.value));
}

function postgresSources(sources: readonly EnumSource[]): ReadonlyMap<string, EnumSource> {
  const byType = new Map<string, EnumSource>();
  for (const source of sources) {
    if (source.postgres_type !== null) byType.set(source.postgres_type, source);
  }
  return byType;
}

/** Postgres cannot remove a label from an enum: the type has to be rebuilt and every dependent column rewritten. */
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

/** A Postgres enum label's position is its sort order, and `ALTER TYPE ... ADD VALUE` can place a new label anywhere but move none. */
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

function assertNoTypeLost(types: ReadonlySet<string>, shipped: ShippedEnums): void {
  const lost = Object.keys(shipped).filter((type) => !types.has(type));
  if (lost.length === 0) return;
  throw new Error(
    `The catalogue no longer declares the Postgres type ${lost.join(', ')}, which a migration has already created. Dropping or renaming a type destroys every column that uses it. Put it back, or write that migration by hand.`,
  );
}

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

function addValuesSql(step: EnumCatchUp): string {
  const statements = step.additions.map(
    (addition) =>
      `ALTER TYPE ${step.type} ADD VALUE IF NOT EXISTS '${addition.value}' ${addition.side} '${addition.neighbour}';`,
  );
  return [sqlComment(step.summary), ...statements].join('\n');
}

function stepSql(step: EnumCatchUp): string {
  if (step.create !== null) return createTypeSql(step, step.create);
  return addValuesSql(step);
}

const MIGRATION_HEADER = [
  '-- GENERATED FILE. DO NOT EDIT.',
  '-- Source of truth: data/enums/*.yaml',
  '-- Written once by: pnpm generate',
  '-- Adding a value is a change to the source of truth above, not an edit to this',
  '-- file, and a value that has shipped is never removed: the new one is added and',
  '-- the old one is left in place.',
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

export function catchUpSql(steps: readonly EnumCatchUp[]): string {
  return [MIGRATION_HEADER, '', ...steps.map((step) => `${stepSql(step)}\n`)].join('\n');
}
