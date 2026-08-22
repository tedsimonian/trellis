import { PGlite } from '@electric-sql/pglite';
import { loadAuthShim, loadMigrations } from '@trellis/db';
import type { Forecast, ForecastDay, UnitPreferences } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import { task } from '../pipeline/fixtures.test-helper.js';
import { clientOver } from '../read/postgrest-over-pglite.test-helper.js';
import { readDigestSubscribers } from '../read/reach.js';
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
 * `readDigestSubscribers` is the engine's own reader, over the PostgREST stand-in
 * beside it; and `composeFrostInterrupt` is what writes the sentence that is
 * sent. Both scales are stated, so a change that satisfied one by writing it in
 * would fail the other.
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
    frost_probability_resolution: 'ensemble',
    frost_member_count: 30,
  };
}

/** The forecast the pass planned against, in the garden's own timezone. */
function forecast(): Forecast {
  return {
    cell_key: '44.98_-93.27',
    latitude: 44.98,
    longitude: -93.27,
    timezone: GARDEN_TIMEZONE,
    issued_at: '2027-04-16T06:00:00Z',
    provenance: 'the units test',
    days: [frostNight()],
  };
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

/** Signs a caller in as the given profile, in the role a phone connects as. */
async function signIn(db: PGlite, profileId: string): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${profileId}', false);`);
  await db.exec(`SET ROLE authenticated;`);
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

/** The database, with every migration applied and three gardeners in it. */
async function seededDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(await loadAuthShim());
  for (const migration of await loadMigrations()) await db.exec(migration.sql);

  await gardener(db, FAHRENHEIT_GARDENER, { length: 'imperial', temperature: 'fahrenheit' });
  await gardener(db, CELSIUS_GARDENER, { length: 'metric', temperature: 'celsius' });
  await gardener(db, UNASKED_GARDENER, null);

  // Back to the owning role, because the engine reads across every profile and
  // row level security would otherwise show it one gardener's row.
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
  return db;
}

/**
 * The title the frost interrupt would send that gardener, read out of the
 * account.
 *
 * The units come off the profile through the engine's own reader rather than
 * being handed in, which is the whole claim: a scale that never reached the
 * account cannot reach the message.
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

beforeAll(async () => {
  db = await seededDatabase();
});

describe('the frost interrupt, in the scale the account holds', () => {
  it('says the night in Fahrenheit for a gardener whose account says Fahrenheit', async () => {
    expect(await frostTitleFor(db, FAHRENHEIT_GARDENER)).toBe('Frost tonight, low of 30°F');
  });

  it('says the same night in Celsius for a gardener whose account says Celsius', async () => {
    expect(await frostTitleFor(db, CELSIUS_GARDENER)).toBe('Frost tonight, low of -1°C');
  });

  it('says it in the unit the figure is stored in where nobody has been asked', async () => {
    // An account that has never had units written behaves exactly as it did
    // before any of this: the columns say nothing, and the message is written in
    // the scale the forecast itself is in.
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
