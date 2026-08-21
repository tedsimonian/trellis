import { PGlite } from '@electric-sql/pglite';
import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { rowsForCrop } from '@trellis/crop-publish';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { loadAuthShim, loadMigrations } from '@trellis/db';
import { newGarden } from '@trellis/db/garden';
import type { ClimateCell, GardenSpace, Planting } from '@trellis/domain';
import { loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { oneTimeJobIsDone } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { clientOver } from './postgrest-over-pglite.test-helper.js';
import { readClimateCell } from './climate.js';
import { readOwnedSpaceIds, readSpaceState } from './space.js';

/**
 * The seam, end to end: a garden written the way onboarding writes it, read
 * back the way a scheduled pass reads it.
 *
 * `create_garden` is the phone's write path and `readSpaceState` is the
 * engine's read path, and until this file existed nothing anywhere put the two
 * in the same room. A column the function forgot, an enumeration it wrote as
 * the wrong string, a timestamp that came back as the day before: every one of
 * those is a garden that looks written and cannot be planned for, and every one
 * of them would first have been noticed by a gardener who got no tasks.
 *
 * It runs against the real migrations in an in-process PostgreSQL, as the
 * engine's own role, and it reads with the engine's own readers rather than
 * with a query written for the occasion. See
 * `postgrest-over-pglite.test-helper.ts` for what makes that possible.
 */

/** The gardener who owns everything below. Their profile id is their auth user. */
const GARDENER = '009c1fce-65f9-4a36-8ff5-ef270bf9fe2c';

/** The template a staking card is written from, which is what the record is keyed on. */
const STAKE_TEMPLATE = 'support.stake';

/** The day the stake went in, which is the day the gardener answered for. */
const THE_DAY_IT_WENT_IN = '2027-07-15';

/** A second gardener, so a garden can be shown not to reach the wrong account. */
const STRANGER = '11111111-2222-3333-4444-555555555555';

/**
 * The identity a published crop is given.
 *
 * Deterministic rather than random, because a test that cannot be run twice to
 * the same result is a test whose failure cannot be read. It is shaped as a
 * version 4 identifier because that is what every uuid in this schema is, and
 * the engine's own row schemas check the shape.
 */
function cropIdFor(index: number): string {
  return `f0000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

/** A database with the real migrations applied and two gardeners in it. */
async function freshDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(await loadAuthShim());
  for (const migration of await loadMigrations()) await db.exec(migration.sql);
  await db.exec(
    `INSERT INTO profiles (id, auth_user_id, timezone, first_auth_provider) VALUES
       ('${GARDENER}', '${GARDENER}', 'America/Chicago', 'google'),
       ('${STRANGER}', '${STRANGER}', 'America/Chicago', 'google');`,
  );
  return db;
}

/**
 * Publishes the crops a garden plants, the way `pnpm crops:publish` does.
 *
 * `rowsForCrop` is that command's own mapping, so the rows here are the rows a
 * real project holds rather than a shape invented for a test.
 */
async function publish(db: PGlite, records: readonly CropRecord[]): Promise<void> {
  for (const [index, record] of records.entries()) {
    const row = {
      ...rowsForCrop(record).crop,
      id: cropIdFor(index),
      seeded_at: new Date().toISOString(),
    };
    await db.exec(
      `INSERT INTO crops SELECT * FROM jsonb_populate_record(NULL::crops, $crop$${JSON.stringify(row)}$crop$::jsonb);`,
    );
  }
}

/** The signed-in mobile client, which is who writes a garden. */
async function asGardener(db: PGlite, profileId: string): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${profileId}', false);`);
  await db.exec(`SET ROLE authenticated;`);
}

/** The engine's own role, which is who reads one. */
async function asEngine(db: PGlite): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
  await db.exec(`SET ROLE trellis_app;`);
}

/** The measured cell for a garden's coordinate, as `data/climate` holds it. */
async function cellFor(space: GardenSpace): Promise<ClimateCell> {
  const key = climateCellKey(space.location.latitude, space.location.longitude);
  const cell = (await loadClimateCells()).get(key);
  if (cell === undefined) throw new Error(`No climate cell for ${key}.`);
  return cell;
}

/** What one round trip needs, gathered once for the whole file. */
interface Fixture {
  readonly space: GardenSpace;
  readonly cell: ClimateCell;
  readonly crops: ReadonlyMap<string, CropRecord>;
}

/** One committed garden, with the cell and the records it needs. */
async function fixtureFor(file: string): Promise<Fixture> {
  const space = await loadSpaceFile(file);
  const records = await loadValidatedCrops();
  const planted = new Set(space.plantings.map((planting) => planting.crop_slug));
  return {
    space,
    cell: await cellFor(space),
    crops: new Map(
      records.filter((record) => planted.has(record.slug)).map((record) => [record.slug, record]),
    ),
  };
}

/** Writes one garden as the gardener and hands back the space the engine sees. */
async function roundTrip(db: PGlite, fixture: Fixture): Promise<GardenSpace> {
  await publish(db, [...fixture.crops.values()]);
  await asGardener(db, GARDENER);
  const document = JSON.stringify(newGarden(fixture));
  // The space out of the document the function answers with. It also names each
  // container it wrote, which is what lets the phone add a plant later; see
  // `0019_garden_identities.sql`.
  const written = await db.query<{ id: string }>(
    `SELECT create_garden($garden$${document}$garden$::jsonb) ->> 'space' AS id;`,
  );
  const spaceId = written.rows[0]?.id;
  if (spaceId === undefined) throw new Error('create_garden returned nothing.');

  await asEngine(db);
  const state = await readSpaceState(clientOver(db), spaceId);
  if (state === null) throw new Error('The engine could not find the garden it had just written.');
  return state.space;
}

/**
 * What a planting is, apart from the identity a database gave it.
 *
 * Two radish sowings a fortnight apart are two rows of the same crop, so the
 * crop alone will not tell them apart. This is the whole of what a gardener
 * said about one planting.
 */
function plantingKey(planting: Planting): string {
  return [
    planting.crop_slug,
    planting.cultivar ?? '',
    planting.current_stage_key,
    planting.stage_entered_on,
  ].join('|');
}

/**
 * The fields of a planting this reader does not read off the plantings row.
 *
 * `hardening_off_days_done` and the two dates beside it have no column at all
 * and are derived from the task history. `supply_marks` does have one, in
 * `planting_supply_marks` since `0028_what_the_gardener_already_has.sql`, and
 * this reader does not select it yet; the phone's own reader in
 * `@trellis/db/garden` does.
 *
 * Either way a new garden comes back saying nothing has been done to it,
 * whatever a committed fixture happens to state. That is the read path being
 * honest, and it is asserted on its own below rather than compared away
 * silently.
 *
 * `jobs_done` is deliberately not on this list. It is read back off
 * `planting_jobs_done` as of 21 August 2026, and the case at the foot of this
 * file is what proves it.
 */
const DERIVED_FROM_HISTORY: readonly string[] = [
  'supply_marks',
  'hardening_off_days_done',
  'last_hardened_off_on',
  'last_watered_on',
];

/** One planting, less the fields no column holds. */
function storedFields(planting: Planting): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(planting).filter(([field]) => !DERIVED_FROM_HISTORY.includes(field)),
  );
}

/** Orders a list by a key, so two gardens can be compared item by item. */
function byKey<TItem>(key: (item: TItem) => string): (a: TItem, b: TItem) => number {
  return (a, b) => key(a).localeCompare(key(b));
}

/**
 * A garden with the identities stripped off it.
 *
 * The device's own names for a space, its containers and its plantings are not
 * what the database stores: Postgres mints the identity every row keeps, and
 * the container key travels only far enough to say which planting sits in
 * which. So each is replaced by what a gardener would call the thing, which
 * also gives the two lists an order, because the engine reads them back in the
 * order of identities that did not exist when the garden was written.
 * Everything else has to survive the trip exactly.
 */
function comparableGarden(space: GardenSpace): unknown {
  const labels = new Map(space.containers.map((container) => [container.id, container.label]));
  return {
    ...space,
    id: null,
    containers: space.containers
      .map((container) => ({ ...container, id: container.label }))
      .sort(byKey((container) => container.id)),
    plantings: space.plantings
      .map((planting) => ({
        ...storedFields(planting),
        id: plantingKey(planting),
        container_id: labels.get(planting.container_id) ?? planting.container_id,
      }))
      .sort(byKey((planting) => planting.id)),
  };
}

describe('a garden written by create_garden', () => {
  it('comes back to the engine as the garden that was written', async () => {
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-app-seed.yaml');
      const read = await roundTrip(db, fixture);

      expect(comparableGarden(read)).toStrictEqual(comparableGarden(fixture.space));
    } finally {
      await db.close();
    }
  });

  it('comes back saying nothing has been done to it yet', async () => {
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-app-seed.yaml');
      const read = await roundTrip(db, fixture);

      // The three fields with no column of their own, read off a task history
      // that a garden written a moment ago cannot have.
      for (const planting of read.plantings) {
        expect(planting.supply_marks).toStrictEqual([]);
        expect(planting.hardening_off_days_done).toBe(0);
        expect(planting.last_watered_on).toBeUndefined();
        // This one does have a table, and it is empty because nothing has been
        // answered rather than because nothing is selected. The case below is
        // the same garden with a row in it.
        expect(planting.jobs_done).toStrictEqual([]);
      }
    } finally {
      await db.close();
    }
  });

  it('brings a greenhouse profile with it, which a greenhouse cannot be read without', async () => {
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-greenhouse.yaml');
      const read = await roundTrip(db, fixture);

      expect(read.greenhouse).toStrictEqual(fixture.space.greenhouse);
    } finally {
      await db.close();
    }
  });

  it('sits in a climate cell the engine finds from the coordinate alone', async () => {
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-app-seed.yaml');
      await roundTrip(db, fixture);

      const guarded = await readClimateCell(
        clientOver(db),
        fixture.space.location.latitude,
        fixture.space.location.longitude,
      );

      // The measurement, not the guarded reading: the guard runs where a cell is
      // read, and it is what `readClimateCell` has just run.
      expect(guarded.cell.cell_key).toBe(fixture.cell.cell_key);
      expect(guarded.cell.growing_season_days).toBe(fixture.cell.growing_season_days);
    } finally {
      await db.close();
    }
  });

  it('carries a one-time job the gardener has already done, so the pass stops offering it', async () => {
    // The other half of `0030_a_job_done_once_stays_done.sql`. `rejectForSettled`
    // refuses a `once_per_planting` candidate the plant already records, and a
    // scheduled pass is by definition a garden loaded fresh: nothing it plans
    // against was ever folded in memory. So a record the reader did not select
    // would hand the gardener the staking card again every seven days for the
    // rest of the season, which is exactly what PR 221 set out to stop.
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-app-seed.yaml');
      const read = await roundTrip(db, fixture);
      const [planting] = read.plantings;
      if (planting === undefined) throw new Error('The seeded garden holds no plant.');
      expect(oneTimeJobIsDone(planting, 'support')).toBe(false);

      // The gardener answering the card, through the one function that may write
      // this table. Their own role and their own row level security, so a record
      // that could not be written would fail here rather than later.
      await asGardener(db, GARDENER);
      await db.query(`SELECT set_job_done($1::uuid, $2::text, $3::date);`, [
        planting.id,
        STAKE_TEMPLATE,
        THE_DAY_IT_WENT_IN,
      ]);

      await asEngine(db);
      const again = await readSpaceState(clientOver(db), read.id);
      if (again === null) throw new Error('The engine lost the garden it had just read.');
      const settled = again.space.plantings.find((row) => row.id === planting.id);
      if (settled === undefined) throw new Error('The garden came back without that plant.');

      expect(settled.jobs_done).toStrictEqual([
        { template_id: STAKE_TEMPLATE, on: THE_DAY_IT_WENT_IN },
      ]);
      expect(oneTimeJobIsDone(settled, 'support')).toBe(true);

      // And only that plant. A stake driven in next to one tomato says nothing
      // whatever about the tomato beside it, which is why the record is per
      // planting rather than per crop.
      const others = again.space.plantings.filter((row) => row.id !== planting.id);
      expect(others.map((row) => row.jobs_done)).toStrictEqual(others.map(() => []));
    } finally {
      await db.close();
    }
  });

  it('is owned by the gardener who wrote it and by nobody else', async () => {
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-app-seed.yaml');
      await roundTrip(db, fixture);
      const client = clientOver(db);

      expect(await readOwnedSpaceIds(client, GARDENER)).toHaveLength(1);
      expect(await readOwnedSpaceIds(client, STRANGER)).toStrictEqual([]);
    } finally {
      await db.close();
    }
  });
});
