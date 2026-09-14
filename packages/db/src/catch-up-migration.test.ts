import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

import { byMigrationOrder, loadAuthShim, loadMigrations } from './migrations.js';
import { readSchemaFromMigrations, readSchemaShape, type SchemaShape } from './schema.js';

/**
 * The catch-up this file is about.
 *
 * Hand written rather than generated, and numbered with five digits so it lands
 * between `0032` and `0033`. See its own header for why.
 */
const CATCH_UP = '00325_types_added_to_0001_after_it_was_applied.sql';

/**
 * The generated catch-up that opens by altering one of the eight types.
 *
 * This is the file `pnpm db:migrate --environment development` died on, on
 * 22 August 2026, with `type "late_sowing_habit" does not exist`.
 */
const NEXT_CATCH_UP = '0033_enum_catchup.sql';

/**
 * The eight Postgres types the development project had never received.
 *
 * Established by asking both hosted projects what their `0001_enums.sql`
 * recorded running, on 22 August 2026. See
 * `docs/development-database-behind-2026-08-22.md`.
 */
const CAUGHT_UP_TYPES = [
  'late_sowing_habit',
  'leaf_tone',
  'notification_channel',
  'plant_archetype',
  'readiness_mark',
  'space_purpose',
  'supply_kind',
  'weekly_time_budget',
];

/**
 * What `plant_archetype` held before 14 August 2026.
 *
 * The two labels this catch-up places are `tuber` and `tree`. A project that
 * already holds the type without them is the case an `ADD VALUE` has to serve,
 * and it is the only one of the eight where anything is added rather than
 * created whole.
 */
const NINE_LABEL_ARCHETYPE = `
  create type plant_archetype as enum (
    'rosette', 'root', 'fruiting', 'vine', 'herb', 'allium', 'brassica', 'flower', 'micro'
  );
`;

/**
 * Reads one migration off disk.
 *
 * @param name - The filename.
 * @returns The SQL in it.
 * @throws {Error} When the file is not there under that name.
 */
async function readMigration(name: string): Promise<string> {
  const migration = (await loadMigrations()).find((entry) => entry.name === name);
  if (migration === undefined) throw new Error(`supabase/migrations holds no ${name}.`);
  return migration.sql;
}

/**
 * What a later catch-up says about one of the eight types, and nothing else.
 *
 * A generated catch-up carries whatever the catalogue grew, which is wider than
 * the eight this file repairs: `0041_enum_catchup.sql` alters
 * `greenhouse_ventilation`, which `0001_enums.sql` creates and this repair does
 * not, so a later file handed over whole to a database holding the eight alone
 * fails on a type that was never missing.
 *
 * The generator writes one `ALTER TYPE <name> ADD VALUE` per line and nothing
 * else executable, so which type a statement is about is read off the front of
 * the line rather than parsed.
 *
 * @param sql - A generated catch-up.
 * @returns Its statements about the eight, in order, or an empty string.
 */
function labelsPlacedOnTheEight(sql: string): string {
  return sql
    .split('\n')
    .filter((line) => CAUGHT_UP_TYPES.some((name) => line.startsWith(`ALTER TYPE ${name} `)))
    .join('\n');
}

/**
 * Reads the catch-up migration off disk, with every later label it owes.
 *
 * **The repair is the run rather than the one file**, which is what a project
 * being caught up really receives: `supabase db push` applies everything a
 * project is missing in version order, so a database given this file is given
 * the generated catch-ups that follow it in the same pass.
 *
 * That distinction cost nothing until 5 September 2026, because this file
 * creates each of the eight types whole with the labels the catalogue held on
 * 22 August 2026 and nothing had added a label to one of them since. Two bands
 * joined `weekly_time_budget` that day, `0049_enum_catchup.sql` places them, and
 * this file cannot: it is history, it was applied to a real project, and it is
 * never rewritten.
 *
 * The run is derived from the directory rather than listed, because a list here
 * would go stale in silence the next time the catalogue grows. Only the
 * generator ever writes an `ALTER TYPE ... ADD VALUE`, and it writes it into a
 * file named for what it is, so every `_enum_catchup.sql` sorting after this one
 * is the whole of what can move one of the eight.
 *
 * @returns The SQL to apply, in the order a migration run applies it.
 * @throws {Error} When the file is not there under the name above.
 */
async function readCatchUpRun(): Promise<readonly string[]> {
  const migrations = await loadMigrations();
  const first = await readMigration(CATCH_UP);
  const after = migrations
    .filter(
      (entry) =>
        entry.name.endsWith('_enum_catchup.sql') && byMigrationOrder(entry.name, CATCH_UP) > 0,
    )
    .toSorted((left, right) => byMigrationOrder(left.name, right.name))
    .map((entry) => labelsPlacedOnTheEight(entry.sql))
    .filter((sql) => sql !== '');
  return [first, ...after];
}

/**
 * Applies some SQL to a fresh in-process PostgreSQL and throws what it throws.
 *
 * @param statements - The SQL to apply, in order.
 * @throws {Error} Whatever PostgreSQL refuses.
 */
async function apply(statements: readonly string[]): Promise<void> {
  const database = new PGlite();
  try {
    for (const sql of statements) await database.exec(sql);
  } finally {
    await database.close();
  }
}

/**
 * The facts a database states about the eight types this catch-up covers.
 *
 * @param shape - What a database states.
 * @returns Its labels and their order, for those types alone.
 */
function archetypeFacts(shape: SchemaShape): readonly string[] {
  return shape
    .filter((answer) => answer.aspect === 'enum label' || answer.aspect === 'enum label order')
    .flatMap((answer) => answer.facts)
    .filter((fact) => CAUGHT_UP_TYPES.some((name) => fact.startsWith(`enum ${name} `)))
    .toSorted();
}

/**
 * Runs some SQL against a fresh in-process PostgreSQL and reads what it states.
 *
 * @param statements - The SQL to apply, in order.
 * @returns Its labels and their order, for the eight types.
 */
async function factsAfter(statements: readonly string[]): Promise<readonly string[]> {
  const database = new PGlite();
  try {
    for (const sql of statements) await database.exec(sql);
    return archetypeFacts(await readSchemaShape(async (sql) => (await database.query(sql)).rows));
  } finally {
    await database.close();
  }
}

describe('the catch-up for the types added to 0001 after it was applied', () => {
  it('leaves a database holding exactly what the migrations state, and in the same order', async () => {
    const wanted = archetypeFacts(await readSchemaFromMigrations());
    expect(wanted.length).toBeGreaterThan(0);
    expect(await factsAfter(await readCatchUpRun())).toEqual(wanted);
  });

  it('places the two labels a hand repair appended, on a database that already holds the type', async () => {
    // This is the development project's own state: `plant_archetype` was
    // created by an older `0001_enums.sql`, so the type is there and the two
    // labels 14 August 2026 added to it are not.
    const wanted = archetypeFacts(await readSchemaFromMigrations());
    expect(await factsAfter([NINE_LABEL_ARCHETYPE, ...(await readCatchUpRun())])).toEqual(wanted);
  });

  it('runs inside one transaction, which is what a migration is applied in', async () => {
    const wanted = archetypeFacts(await readSchemaFromMigrations());
    const run = await readCatchUpRun();
    expect(
      await factsAfter([NINE_LABEL_ARCHETYPE, ...run.map((sql) => `begin;\n${sql}\ncommit;`)]),
    ).toEqual(wanted);
  });

  it('does nothing the second time, so a project that has it can be given it again', async () => {
    const run = await readCatchUpRun();
    expect(await factsAfter([...run, ...run])).toEqual(
      archetypeFacts(await readSchemaFromMigrations()),
    );
  });

  it('changes nothing at all on a database built from every migration', async () => {
    const before = await readSchemaFromMigrations();
    const database = new PGlite();
    try {
      // The same test-only `auth.uid()` shim `pnpm db:verify` puts in front of
      // the migrations, because `current_profile_id()` will not compile without one.
      await database.exec(await loadAuthShim());
      for (const migration of await loadMigrations()) await database.exec(migration.sql);
      for (const sql of await readCatchUpRun()) await database.exec(sql);
      const after = await readSchemaShape(async (sql) => (await database.query(sql)).rows);
      expect(archetypeFacts(after)).toEqual(archetypeFacts(before));
    } finally {
      await database.close();
    }
  });
});

describe('where the catch-up applies in the run', () => {
  it('is handed back after 0032 and before 0033, which is the only place it can go', async () => {
    // `0033_enum_catchup.sql` alters one of the eight types, so a reader that
    // applied this file after it would apply it too late to be any use.
    const names = (await loadMigrations()).map((migration) => migration.name);
    const at = names.indexOf(CATCH_UP);
    expect(at).toBeGreaterThan(0);
    expect(names[at - 1]).toMatch(/^0032_/);
    expect(names[at + 1]).toBe(NEXT_CATCH_UP);
  });

  it('orders by version rather than by filename, which disagree at five digits', () => {
    // `_` is above every digit in the character set, so a filename sort puts
    // `00325` before `0032`, and a version sort puts it after.
    expect(byMigrationOrder(CATCH_UP, '0032_what_the_shade_is_standing_until.sql')).toBeGreaterThan(
      0,
    );
    expect(byMigrationOrder(CATCH_UP, NEXT_CATCH_UP)).toBeLessThan(0);
  });

  it('is what lets the next catch-up apply at all', async () => {
    // The failure this whole change is about, reproduced: a database that never
    // received `late_sowing_habit` refuses the migration that alters it.
    const next = await readMigration(NEXT_CATCH_UP);
    await expect(apply([next])).rejects.toThrow(/late_sowing_habit/);
    await expect(apply([await readMigration(CATCH_UP), next])).resolves.toBeUndefined();
  });
});
