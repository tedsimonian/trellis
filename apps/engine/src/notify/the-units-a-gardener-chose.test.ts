import { PGlite } from '@electric-sql/pglite';
import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { rowsForCrop } from '@trellis/crop-publish';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { loadAuthShim, loadMigrations } from '@trellis/db';
import { newGarden } from '@trellis/db/garden';
import { readForecast } from '@trellis/domain';
import type {
  ClimateCell,
  ForecastDay,
  ForecastReading,
  GardenSpace,
  UnitPreferences,
} from '@trellis/domain';
import { loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { beforeAll, describe, expect, it } from 'vitest';

import { unitsFrom } from '../pipeline/assemble.js';
import { task } from '../pipeline/fixtures.test-helper.js';
import { clientOver } from '../read/postgrest-over-pglite.test-helper.js';
import { readDigestSubscribers } from '../read/reach.js';
import { readSpaceState } from '../read/space.js';
import { composeFrostInterrupt } from './interrupt.js';

/**
 * The scale a gardener reads their numbers in, from the account to the message.
 *
 * This is the defect of 22 August 2026, held down at the one place it costs
 * something. The You tab's two unit rows wrote to the device and nothing else,
 * `profiles.length_unit_system` and `profiles.temperature_unit` had never been
 * written by anything at all, and the server renders every notification from
 * those two columns. So a Minneapolis gardener whose app read Fahrenheit was
 * sent "Frost tonight, low of -1°C". The design system's copy rule 6 for that
 * exact message is that the interrupt says the number, because a beginner does
 * not know what a frost warning means for a tomato seedling and a negative
 * number is something they act on. The number arrived in a scale they do not
 * read.
 *
 * Nothing here is a mock. The migrations are the real ones, applied to an
 * in-process PostgreSQL; `set_unit_preferences` is the function the phone calls;
 * the readers are the engine's own, over the PostgREST stand-in beside them; and
 * `composeFrostInterrupt` is what writes the sentence that is sent. Both scales
 * are stated, so a change that satisfied one by writing it in would fail the
 * other.
 *
 * **Two readers hold the same two columns, and the pass is the one production
 * uses.** `readSpaceState` is what a scheduled pass reads, `unitsFrom` in
 * `pipeline/assemble.ts` is what turns that row into the units every sentence
 * the pass writes is rendered in, and `pass.ts` hands those to
 * `composeFrostInterrupt`. So the pass half below is the path the defect
 * travelled, and a mapping that swapped the two halves or read the column
 * straight has to fail it.
 *
 * `readDigestSubscribers` is the other reader, and its `units` field went two
 * days without a production consumer: `functions/daily-digest.ts` composed
 * without units until the stored copy was unwound on 29 August 2026, and it
 * hands them to `composeDigest` now. Its half below composes a frost interrupt
 * rather than a digest, so what it proves is the reader itself, which is the
 * half `frostTitleFromPass` above cannot reach; `digest.test.ts` is where the
 * message that reader really feeds is held.
 *
 * The production schedules are stood down by the captain's decision of 19 August
 * 2026 and stay down, so this proves it where the message is composed rather
 * than where one is delivered.
 */

/** The gardener who reads Fahrenheit. Their profile id is their auth user. */
const FAHRENHEIT_GARDENER = '009c1fce-65f9-4a36-8ff5-ef270bf9fe2c';

/** The gardener who reads Celsius. */
const CELSIUS_GARDENER = '4e5cb1d9-0a1a-4b60-9d21-b3b0e5b3fa11';

/** The gardener nobody has ever asked, whose account still says nothing. */
const UNASKED_GARDENER = '7f2a4f36-6c48-4a7f-9a2e-2f4d4a9b1c33';

/** The instant the pass runs at, inside the frost job's own window. */
const AT = new Date('2027-04-16T18:00:00Z');

/** The night the warning is about, which is a degree below freezing. */
const NIGHT_LOW_C = -1;

/** A garden in Minneapolis, which is where the audit measured this. */
const GARDEN_TIMEZONE = 'America/Chicago';

/** The one forecast day, with only the fields the interrupt reads worth setting. */
function frostNight(): ForecastDay {
  return {
    date: '2027-04-16',
    temperature_min_c: NIGHT_LOW_C,
    temperature_max_c: 9,
    precipitation_mm: 0,
    precipitation_probability: 0,
    soil_temperature_c: 6,
    sunshine_fraction: 0.5,
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: 0.7,
    frost_band: 'high',
    temperature_min_source: 'multi_model_median',
    temperature_max_source: 'multi_model_median',
    frost_probability_resolution: 'ensemble',
    frost_member_count: 30,
  };
}

/** The forecast the pass planned against, in the garden's own timezone. */
function forecast(): ForecastReading {
  return readForecast({
    cell_key: '44.98_-93.27',
    latitude: 44.98,
    longitude: -93.27,
    timezone: GARDEN_TIMEZONE,
    issued_at: '2027-04-16T06:00:00Z',
    provenance: 'the units test',
    days: [frostNight()],
  });
}

/** The frost job the high band produces: urgency 5, and about a frost. */
function frostTask() {
  return task({
    id: 'task-frost',
    template_id: 'frost.protect.cover',
    headline: 'Cover the tomatoes tonight',
    card_body: 'Frost is likely, at about 70 percent.',
    urgency: 5,
    window_start: new Date('2027-04-16T00:00:00Z'),
    window_end: new Date('2027-04-17T00:00:00Z'),
  });
}

/** The committed garden each gardener is given, so a pass has one to read. */
const GARDEN_FIXTURE = 'fixtures/minneapolis-app-seed.yaml';

/**
 * When the crop catalogue was published into this database.
 *
 * A fixed instant rather than the wall clock, so two runs of this file seed the
 * same rows. Nothing here reads it back; `crops.seeded_at` is NOT NULL and a
 * published row has to carry one.
 */
const CROPS_SEEDED_AT = '2026-08-01T00:00:00Z';

/** Signs a caller in as the given profile, in the role a phone connects as. */
async function signIn(db: PGlite, profileId: string): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${profileId}', false);`);
  await db.exec(`SET ROLE authenticated;`);
}

/** The engine's own role, which is who a scheduled pass reads a garden as. */
async function asEngine(db: PGlite): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
  await db.exec(`SET ROLE trellis_app;`);
}

/** The owning role, which is what everything outside a read as the engine uses. */
async function asOwner(db: PGlite): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
}

/**
 * The identity a published crop is given.
 *
 * Deterministic rather than random, because a run that cannot be repeated to the
 * same result is a run whose failure cannot be read. Shaped as a version 4
 * identifier because that is what every uuid in this schema is, and the engine's
 * own row schemas check the shape.
 */
function cropIdFor(index: number): string {
  return `f0000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

/** One committed garden, with the measured cell and the records it plants. */
interface Garden {
  readonly space: GardenSpace;
  readonly cell: ClimateCell;
  readonly crops: ReadonlyMap<string, CropRecord>;
}

/** Reads that garden off disk, the way every tool that plans over one does. */
async function gardenFixture(): Promise<Garden> {
  const space = await loadSpaceFile(GARDEN_FIXTURE);
  const planted = new Set(space.plantings.map((planting) => planting.crop_slug));
  const records = (await loadValidatedCrops()).filter((record) => planted.has(record.slug));
  const key = climateCellKey(space.location.latitude, space.location.longitude);
  const cell = (await loadClimateCells()).get(key);
  if (cell === undefined) throw new Error(`No climate cell for ${key}.`);
  return { space, cell, crops: new Map(records.map((record) => [record.slug, record])) };
}

/**
 * Publishes the crops that garden plants, the way `pnpm crops:publish` does.
 *
 * `rowsForCrop` is that command's own mapping, so the rows are the rows a real
 * project holds rather than a shape invented here.
 */
async function publishCrops(db: PGlite, records: readonly CropRecord[]): Promise<void> {
  for (const [index, record] of records.entries()) {
    const row = {
      ...rowsForCrop(record).crop,
      id: cropIdFor(index),
      seeded_at: CROPS_SEEDED_AT,
    };
    await db.exec(
      `INSERT INTO crops SELECT * FROM jsonb_populate_record(NULL::crops, $crop$${JSON.stringify(row)}$crop$::jsonb);`,
    );
  }
}

/**
 * Gives one gardener that garden, through the function the phone calls.
 *
 * `create_garden` touches no unit column, so the answer written above it stands,
 * and the space it mints is what a scheduled pass would be handed.
 *
 * @returns The identity of the space it wrote.
 */
async function writeGarden(db: PGlite, profileId: string, garden: Garden): Promise<string> {
  await signIn(db, profileId);
  const document = JSON.stringify(newGarden(garden));
  const written = await db.query<{ id: string }>(
    `SELECT create_garden($garden$${document}$garden$::jsonb) ->> 'space' AS id;`,
  );
  const spaceId = written.rows[0]?.id;
  if (spaceId === undefined) throw new Error(`create_garden wrote no space for ${profileId}.`);
  return spaceId;
}

/**
 * One gardener, created and then answered for the way the app answers.
 *
 * `ensure_profile` is the sign-in call and `set_unit_preferences` is the You
 * tab's, both made as the signed-in role, so nothing here writes a column the
 * phone could not write itself.
 */
async function gardener(
  db: PGlite,
  profileId: string,
  chosen: UnitPreferences | null,
): Promise<void> {
  await signIn(db, profileId);
  await db.query(`SELECT ensure_profile('${GARDEN_TIMEZONE}', 'en-US', 'google');`);
  if (chosen === null) return;
  await db.query(
    `SELECT set_unit_preferences('${chosen.length}'::unit_system, '${chosen.temperature}'::temperature_unit);`,
  );
}

/** The database, and the space a pass over each gardener's garden runs on. */
interface Seeded {
  readonly db: PGlite;
  readonly spaces: ReadonlyMap<string, string>;
}

/** The database, with every migration applied and three gardeners in it. */
async function seededDatabase(): Promise<Seeded> {
  const db = new PGlite();
  await db.exec(await loadAuthShim());
  for (const migration of await loadMigrations()) await db.exec(migration.sql);

  await gardener(db, FAHRENHEIT_GARDENER, { length: 'imperial', temperature: 'fahrenheit' });
  await gardener(db, CELSIUS_GARDENER, { length: 'metric', temperature: 'celsius' });
  await gardener(db, UNASKED_GARDENER, null);

  // One garden each, so the pass has something to read them off. The three
  // plant the same committed fixture, because what is under test is the two
  // columns on the profile rather than anything about the beds.
  const garden = await gardenFixture();
  await db.exec(`RESET ROLE;`);
  await publishCrops(db, [...garden.crops.values()]);
  const spaces = new Map<string, string>();
  for (const profileId of [FAHRENHEIT_GARDENER, CELSIUS_GARDENER, UNASKED_GARDENER]) {
    spaces.set(profileId, await writeGarden(db, profileId, garden));
  }

  // Back to the owning role, because the engine reads across every profile and
  // row level security would otherwise show it one gardener's row.
  await asOwner(db);
  return { db, spaces };
}

/**
 * The title a scheduled pass would send that gardener.
 *
 * This is the production path and the one the defect travelled. `readSpaceState`
 * is the read a pass makes, `unitsFrom` is the mapping it makes of the profile
 * row it read, and `pass.ts` hands the result to `composeFrostInterrupt`
 * unchanged. Nothing is passed in, so a mapping that read the wrong column, took
 * the halves the wrong way round, or skipped `unitPreferencesOf` and let a null
 * through changes the sentence that comes out.
 */
async function frostTitleFromPass(
  db: PGlite,
  spaces: ReadonlyMap<string, string>,
  profileId: string,
): Promise<string | undefined> {
  const spaceId = spaces.get(profileId);
  if (spaceId === undefined) throw new Error(`No garden for ${profileId}.`);
  await asEngine(db);
  const state = await readSpaceState(clientOver(db), spaceId);
  await asOwner(db);
  if (state === null) throw new Error(`The engine could not find the garden for ${profileId}.`);
  return composeFrostInterrupt({
    tasks: [frostTask()],
    forecast: forecast(),
    at: AT,
    units: unitsFrom(state),
  })?.title;
}

/**
 * The same title, off the digest reader instead.
 *
 * `readDigestSubscribers` carries the two units as well, and nothing in
 * production reads that field yet, so this holds the reader itself rather than
 * the sending path: the digest is what will read it, and it must be right the
 * day it does.
 */
async function frostTitleFor(db: PGlite, profileId: string): Promise<string | undefined> {
  const subscribers = await readDigestSubscribers(clientOver(db));
  const subscriber = subscribers.find((one) => one.profileId === profileId);
  if (subscriber === undefined) throw new Error(`No subscriber for ${profileId}.`);
  return composeFrostInterrupt({
    tasks: [frostTask()],
    forecast: forecast(),
    at: AT,
    units: subscriber.units,
  })?.title;
}

let db: PGlite;
let spaces: ReadonlyMap<string, string>;

beforeAll(async () => {
  ({ db, spaces } = await seededDatabase());
});

describe('the frost interrupt a scheduled pass would send', () => {
  it('says the night in Fahrenheit for a gardener whose account says Fahrenheit', async () => {
    expect(await frostTitleFromPass(db, spaces, FAHRENHEIT_GARDENER)).toBe(
      'Frost tonight, low of 30°F',
    );
  });

  it('says the same night in Celsius for a gardener whose account says Celsius', async () => {
    expect(await frostTitleFromPass(db, spaces, CELSIUS_GARDENER)).toBe(
      'Frost tonight, low of -1°C',
    );
  });

  it('says it in the unit the figure is stored in where nobody has been asked', async () => {
    // An account that has never had units written behaves exactly as it did
    // before any of this: both columns say nothing, `unitPreferencesOf` fills
    // each half with the unit the figure is stored in, and the message is
    // written in the scale the forecast itself is in.
    expect(await frostTitleFromPass(db, spaces, UNASKED_GARDENER)).toBe(
      'Frost tonight, low of -1°C',
    );
  });

  it('reads both halves off the row, not one of them twice', async () => {
    // The mapping takes two columns and a swap between them is the mistake a
    // type cannot catch, because both are strings on the wire. A gardener who
    // answered imperial and Fahrenheit and one who answered metric and Celsius
    // both come out of `unitsFrom` saying exactly what they answered.
    const state = await (async () => {
      await asEngine(db);
      const read = await readSpaceState(clientOver(db), spaces.get(FAHRENHEIT_GARDENER) ?? '');
      await asOwner(db);
      return read;
    })();
    if (state === null) throw new Error('The engine could not find the imperial gardener.');

    expect(unitsFrom(state)).toStrictEqual({ length: 'imperial', temperature: 'fahrenheit' });
  });
});

describe('the frost interrupt, off the digest reader', () => {
  it('says the night in Fahrenheit for a gardener whose account says Fahrenheit', async () => {
    expect(await frostTitleFor(db, FAHRENHEIT_GARDENER)).toBe('Frost tonight, low of 30°F');
  });

  it('says the same night in Celsius for a gardener whose account says Celsius', async () => {
    expect(await frostTitleFor(db, CELSIUS_GARDENER)).toBe('Frost tonight, low of -1°C');
  });

  it('says it in the unit the figure is stored in where nobody has been asked', async () => {
    expect(await frostTitleFor(db, UNASKED_GARDENER)).toBe('Frost tonight, low of -1°C');
  });
});

describe('the account, after the gardener has answered', () => {
  it('holds the choice, so signing out and back in cannot lose it', async () => {
    const rows = await db.query<{ length_unit_system: string; temperature_unit: string }>(
      `SELECT length_unit_system, temperature_unit FROM profiles WHERE id = '${FAHRENHEIT_GARDENER}';`,
    );

    // The device is where this used to live, and a sign-out clears every key
    // that belongs to a gardener. What the account holds is what the next sign
    // in reads back.
    expect(rows.rows[0]).toStrictEqual({
      length_unit_system: 'imperial',
      temperature_unit: 'fahrenheit',
    });
  });

  it('says nothing for an account nobody has answered for', async () => {
    const rows = await db.query<{
      length_unit_system: string | null;
      temperature_unit: string | null;
    }>(
      `SELECT length_unit_system, temperature_unit FROM profiles WHERE id = '${UNASKED_GARDENER}';`,
    );

    // Null and not metric. The difference is what lets the phone write the seed
    // exactly once instead of either rewriting a choice on every launch or, as
    // it did until now, never writing anything at all.
    expect(rows.rows[0]).toStrictEqual({ length_unit_system: null, temperature_unit: null });
  });
});
