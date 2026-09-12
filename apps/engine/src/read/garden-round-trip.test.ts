import { PGlite } from '@electric-sql/pglite';
import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { rowsForCrop } from '@trellis/crop-publish';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { loadAuthShim, loadMigrations } from '@trellis/db';
import { newGarden } from '@trellis/db/garden';
import {
  lastUsableDate,
  readForecast,
  unitPreferencesOf,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
  type Planting,
  type SupplyKind,
} from '@trellis/domain';
import { loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { generateCandidates, oneTimeJobIsDone, supplyAcquiredBy } from '@trellis/task-engine';
import { readRecording } from '@trellis/weather';
import { describe, expect, it } from 'vitest';

import { minutesAWeekFrom } from '../pipeline/assemble.js';
import { clientOver } from './postgrest-over-pglite.test-helper.js';
import { readClimateCell } from './climate.js';
import { readDigestSubscribers, readNotificationAnswers } from './reach.js';
import { readOwnedSpaceIds, readSpaceState, type SpaceState } from './space.js';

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

/**
 * A second gardener, so a garden can be shown not to reach the wrong account.
 *
 * A real version 4 identifier rather than a readable run of digits, because
 * `readDigestSubscribers` parses the identifier it reads and a profile row is
 * always an auth user's own id. It was `11111111-2222-3333-4444-555555555555`
 * until 11 September 2026, which is not one: that read filtered this gardener
 * out on a column before it parsed anything, and the read that replaced the
 * column asks every profile for its answers instead.
 */
const STRANGER = 'b4b8f30e-0d5b-4c2f-9a6d-2f1c8e77a41d';

/**
 * The day a pass over the seeded garden runs.
 *
 * The first day of the committed recording beside that fixture, and it has to
 * be: the generator plans against a forecast, and a garden whose weather sits
 * in a different month from its plants is not a garden. `SEED.firstDay` in
 * `tools/season-seed` is the same day for the same reason.
 */
const THE_DAY_THE_PASS_RUNS = '2026-08-18';

/** Noon, so the day a pass runs on is the same day in every timezone it reads. */
const MIDDAY = 'T12:00:00Z';

/** The supply a seed job is about, as `supply_kind` declares it. */
const SEED = 'seed';

/** What the gardener says when they already hold one, as `readiness_mark` declares it. */
const HAVE_IT = 'have_it';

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

/** Writes one garden as the gardener and hands back the identity Postgres gave it. */
async function writeGarden(db: PGlite, fixture: Fixture): Promise<string> {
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
  return spaceId;
}

/** Reads one garden the way a scheduled pass reads it, which is as the engine. */
async function readAsEngine(db: PGlite, spaceId: string): Promise<SpaceState> {
  await asEngine(db);
  const state = await readSpaceState(clientOver(db), spaceId);
  if (state === null) throw new Error('The engine could not find the garden it was asked for.');
  return state;
}

/** Writes one garden as the gardener and hands back the space the engine sees. */
async function roundTrip(db: PGlite, fixture: Fixture): Promise<GardenSpace> {
  return (await readAsEngine(db, await writeGarden(db, fixture))).space;
}

/** The committed recording for a garden's own cell, which is its weather. */
async function forecastFor(space: GardenSpace, day: string): Promise<Forecast> {
  const key = climateCellKey(space.location.latitude, space.location.longitude);
  const recording = await readRecording(key, day);
  if (recording === null) throw new Error(`No weather recording for ${key} starting ${day}.`);
  return recording;
}

/**
 * Every kind of supply a pass over this garden would ask the gardener to get.
 *
 * The real generator over a garden read fresh out of the database, because the
 * defect this measures is not that a field arrives empty but that a gardener is
 * asked again for seed they have already said they hold. `supplyAcquiredBy` is
 * the engine's own reader of which supply a job is about, so nothing here parses
 * a rule identifier for itself.
 */
async function suppliesAskedFor(
  db: PGlite,
  spaceId: string,
  day: string,
): Promise<readonly SupplyKind[]> {
  const state = await readAsEngine(db, spaceId);
  const { latitude, longitude } = state.space.location;
  const { cell } = await readClimateCell(clientOver(db), latitude, longitude);
  const { candidates } = generateCandidates({
    at: new Date(`${day}${MIDDAY}`),
    today: day,
    units: unitPreferencesOf(state.profile.length_unit_system, state.profile.temperature_unit),
    space: state.space,
    crops: state.crops,
    climate: cell,
    forecast: readForecast(await forecastFor(state.space, day)),
    forecastReach: 'reaches_today',
    minutesAWeek: minutesAWeekFrom(state),
    openTasks: [],
    unanswered: [],
    releasedToday: 0,
    releasedThisWeek: 0,
  });
  return candidates.flatMap((candidate) => supplyAcquiredBy(candidate) ?? []);
}

/**
 * Every plant a pass over this garden would ask the gardener to shade, and the
 * day each card's own window runs to.
 *
 * The real generator over a garden read fresh out of the database, for the
 * reason `suppliesAskedFor` above is: the defect this measures is not that a
 * field arrives empty but that a gardener is asked to shade a bed they already
 * shaded. `lastUsableDate` is the engine's own reading of the last day a window
 * covers, so nothing here works a day out of an instant for itself.
 */
async function bedsAskedToBeShaded(
  db: PGlite,
  spaceId: string,
  day: string,
): Promise<readonly { readonly plantingId: string; readonly until: string }[]> {
  const state = await readAsEngine(db, spaceId);
  const { latitude, longitude } = state.space.location;
  const { cell } = await readClimateCell(clientOver(db), latitude, longitude);
  const { candidates } = generateCandidates({
    at: new Date(`${day}${MIDDAY}`),
    today: day,
    units: unitPreferencesOf(state.profile.length_unit_system, state.profile.temperature_unit),
    space: state.space,
    crops: state.crops,
    climate: cell,
    forecast: readForecast(await forecastFor(state.space, day)),
    forecastReach: 'reaches_today',
    minutesAWeek: minutesAWeekFrom(state),
    openTasks: [],
    unanswered: [],
    releasedToday: 0,
    releasedThisWeek: 0,
  });
  return candidates
    .filter((candidate) => candidate.family === 'heat.protect')
    .flatMap((candidate) =>
      candidate.planting_id === null
        ? []
        : [
            {
              plantingId: candidate.planting_id,
              until: lastUsableDate(candidate),
            },
          ],
    );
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
 * One planting, whole.
 *
 * Nothing is filtered out of it any more. Three fields were until 21 August
 * 2026, because `hardening_off_days_done`, `last_hardened_off_on` and
 * `last_watered_on` had no column at all and the engine built them out of the
 * task history; `0031_what_the_gardener_did_on_the_day.sql` gave each one a
 * column and this reader takes them off the row like everything else.
 *
 * Neither `supply_marks` nor `jobs_done` was ever on that list. Each has a table
 * of its own and each is selected, `planting_supply_marks` as of 21 August 2026
 * and `planting_jobs_done` the same day; the two cases at the foot of this file
 * are what prove it.
 */
function storedFields(planting: Planting): Record<string, unknown> {
  return { ...planting };
}

/**
 * One answer off every plant in a garden, in an order two gardens share.
 *
 * Sorted, because the engine reads plantings back in the order of the
 * identities Postgres minted and the fixture states them in the order the
 * gardener wrote them. Nothing here says which plant said what: `plantingKey`
 * and `comparableGarden` above already prove each answer landed on the plant it
 * belongs to, and this is the claim that the answers themselves survived.
 *
 * @param space - The garden, read back or as the fixture states it.
 * @param answer - What to read off each plant.
 * @returns The answers, sorted.
 */
function daysIn(
  space: GardenSpace,
  answer: (planting: Planting) => string | undefined,
): readonly (string | undefined)[] {
  return space.plantings.map(answer).sort();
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

  it('comes back saying what the garden itself said had been done to it', async () => {
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-app-seed.yaml');
      const read = await roundTrip(db, fixture);

      // The day each plant was last watered, which this fixture states and
      // which had no column to survive in until
      // `0031_what_the_gardener_did_on_the_day.sql`. A garden that came back
      // saying nothing had been watered would restart every cadence.
      expect(daysIn(read, (planting) => planting.last_watered_on)).toStrictEqual(
        daysIn(fixture.space, (planting) => planting.last_watered_on),
      );

      for (const planting of read.plantings) {
        // No run has begun in this garden, and the pair says so together: zero
        // days done and no day at all, which is what the check constraint on
        // the two columns states.
        expect(planting.hardening_off_days_done).toBe(0);
        expect(planting.last_hardened_off_on).toBeUndefined();
        // These two have tables, and both are empty because nothing has been
        // answered rather than because nothing is selected. The two cases below
        // are the same garden with a row in each.
        expect(planting.supply_marks).toStrictEqual([]);
        expect(planting.jobs_done).toStrictEqual([]);
      }
    } finally {
      await db.close();
    }
  });

  it('brings a hardening-off run back part way through, which is where it left off', async () => {
    // The gardener who started at a garden centre, whose two trays are six and
    // three days into their runs. A run that came back at zero would ask for the
    // whole fortnight again and push planting out a fortnight later than the
    // garden really is; `hardeningChain` and `plantOutDayFor` read both fields.
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-bought-plants.yaml');
      const read = await roundTrip(db, fixture);

      expect(daysIn(read, (planting) => String(planting.hardening_off_days_done))).toStrictEqual(
        daysIn(fixture.space, (planting) => String(planting.hardening_off_days_done)),
      );
      expect(daysIn(read, (planting) => planting.last_hardened_off_on)).toStrictEqual(
        daysIn(fixture.space, (planting) => planting.last_hardened_off_on),
      );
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

  it('carries a supply the gardener already has, so the pass stops asking for it', async () => {
    // `planting_supply_marks` arrived with `0028_what_the_gardener_already_has.sql`
    // and this reader left the field at its empty default until 21 August 2026,
    // so a scheduled pass planned against a garden in which the gardener owns
    // nothing. `wantsSupply` refuses a plant marked `have_it`, and a mark the
    // reader could not see put every packet of seed the gardener had already
    // dealt with back on their list. The phone's own reader has always selected
    // it, which is why this was only ever met through work the scheduler raised.
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-app-seed.yaml');
      const spaceId = await writeGarden(db, fixture);

      // The seeded garden holds one sowing chosen and not yet in the ground, so
      // a pass over it asks the gardener to get the seed for it.
      expect(await suppliesAskedFor(db, spaceId, THE_DAY_THE_PASS_RUNS)).toContain(SEED);
      const before = await readAsEngine(db, spaceId);
      const planned = before.space.plantings.filter((row) => row.status === 'planned');
      expect(planned.length).toBeGreaterThan(0);

      // The gardener saying they have it, through the one function that may
      // write this table. Their own role and their own row level security, so a
      // mark that could not be written would fail here rather than later.
      await asGardener(db, GARDENER);
      for (const row of planned) {
        await db.query(`SELECT set_supply_mark($1::uuid, $2::supply_kind, $3::readiness_mark);`, [
          row.id,
          SEED,
          HAVE_IT,
        ]);
      }

      // The whole of the point, and it is asserted before the field it rests on:
      // a pass loading this garden fresh no longer asks for the seed.
      expect(await suppliesAskedFor(db, spaceId, THE_DAY_THE_PASS_RUNS)).not.toContain(SEED);

      const after = await readAsEngine(db, spaceId);
      const marked = after.space.plantings.filter((row) => row.status === 'planned');
      expect(marked.map((row) => row.supply_marks)).toStrictEqual(
        marked.map(() => [{ supply: SEED, mark: HAVE_IT }]),
      );

      // And only the plants the gardener answered about. A packet of radish seed
      // on the shelf says nothing whatever about the tomatoes beside it, which is
      // why the mark is per planting and per supply rather than per garden.
      const others = after.space.plantings.filter((row) => row.status !== 'planned');
      expect(others.map((row) => row.supply_marks)).toStrictEqual(others.map(() => []));
    } finally {
      await db.close();
    }
  });

  it('carries the day the shade comes off, so the pass stops asking for it', async () => {
    // The other half of `0032_what_the_shade_is_standing_until.sql`, and the
    // half a scheduled pass needs most. `readOpenTasks` reads released tasks
    // alone, so an answered cover card stops suppressing the moment it is
    // answered: without a record on the plant the same bed is asked for again
    // the next morning, and the morning after, for as long as the run stays in
    // the forecast. The window that makes one card stand for a whole spell
    // cannot reach this, because the card here is no longer open at all.
    const db = await freshDatabase();
    try {
      const fixture = await fixtureFor('fixtures/minneapolis-app-seed.yaml');
      const spaceId = await writeGarden(db, fixture);

      // The committed recording beside that fixture holds a run of days above
      // one crop's own onset, so a pass over this garden really does ask.
      const asked = await bedsAskedToBeShaded(db, spaceId, THE_DAY_THE_PASS_RUNS);
      expect(asked.length).toBeGreaterThan(0);

      // The gardener answering the card, through the one function that may write
      // this column. Their own role and their own row level security, so a day
      // that could not be written would fail here rather than later. The day is
      // the card's own last usable day and never the day they answered: the card
      // names a spell and its window runs to the end of it.
      await asGardener(db, GARDENER);
      for (const bed of asked) {
        await db.query(`SELECT set_planting_shade_up($1::uuid, $2::date);`, [
          bed.plantingId,
          bed.until,
        ]);
      }

      // The whole of the point, and it is asserted before the field it rests on:
      // a pass loading this garden fresh no longer asks for the same cloth.
      expect(await bedsAskedToBeShaded(db, spaceId, THE_DAY_THE_PASS_RUNS)).toStrictEqual([]);

      const after = await readAsEngine(db, spaceId);
      for (const bed of asked) {
        const shaded = after.space.plantings.find((row) => row.id === bed.plantingId);
        if (shaded === undefined) throw new Error('The garden came back without that plant.');
        expect(shaded.shade_up_until).toBe(bed.until);
      }

      // And only the plants the card named. One sheet covers one crop in one
      // container, so a cloth over the radish says nothing about the basil in
      // the bed beside it.
      const named = new Set(asked.map((bed) => bed.plantingId));
      const others = after.space.plantings.filter((row) => !named.has(row.id));
      expect(others.map((row) => row.shade_up_until)).toStrictEqual(others.map(() => undefined));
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

  it('reads the daily message off the gardener own answer, and no row is the default', async () => {
    // The answer is a row in `notification_preferences` from 0051 and no row is
    // the kind's own declared default, so this read carries no filter at all:
    // every profile comes back with its answers embedded and
    // `notificationIsWanted` decides. Both gardeners have a row on `profiles`,
    // so a read that dropped the judgement rather than making it would answer
    // with two.
    const db = await freshDatabase();
    try {
      // The stranger turns the morning message off, through the one write path
      // there is. The gardener answers nothing at all, which is the ordinary
      // case and is what has to keep the message.
      await asGardener(db, STRANGER);
      await db.exec(
        `SELECT set_notification_preferences('{"daily_message": false}'::jsonb, 7::smallint);`,
      );
      await asEngine(db);

      const subscribers = await readDigestSubscribers(clientOver(db));

      expect(subscribers.map((one) => one.profileId)).toStrictEqual([GARDENER]);
      // And the answers travel with the row rather than being asked for again,
      // because `deliver` gates every send on them.
      expect(subscribers[0]?.answers).toStrictEqual({});
    } finally {
      await db.close();
    }
  });

  it('reads one gardener own answers for the interrupt, which has no profile row to carry them', async () => {
    // The frost warning is raised from a pass over a bed rather than from a
    // sweep over gardeners, so there is nothing in hand to read the answer off
    // and `readNotificationAnswers` is the one read that asks for it alone.
    // Every notification is the gardener's to answer from 11 September 2026,
    // and this is the read that makes the frost warning one of them.
    const db = await freshDatabase();
    try {
      await asGardener(db, GARDENER);
      await db.exec(
        `SELECT set_notification_preferences('{"frost_warning": false}'::jsonb, 7::smallint);`,
      );
      await asEngine(db);

      const client = clientOver(db);
      expect(await readNotificationAnswers(client, GARDENER)).toStrictEqual({
        frost_warning: false,
      });
      // A gardener who has answered nothing answers nothing, rather than
      // answering false: the catalogue is what says what an absent row means.
      expect(await readNotificationAnswers(client, STRANGER)).toStrictEqual({});
    } finally {
      await db.close();
    }
  });
});
