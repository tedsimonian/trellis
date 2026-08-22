import type { CropRecord } from '@trellis/crop-schema/pure';
import { createProbeDatabase } from '@trellis/db';
import { climateCellColumns, newGarden, type MintedGarden } from '@trellis/db/garden';
import type { ClimateCell, GardenSpace } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import type { AddSpaceCall, CreateGardenCall } from '../onboarding/publish';

import { catchUpGarden, type CatchUpSteps } from './catch-up';
import { curatedCrop, gardenSpaceOf } from './garden.test-helper';
import { accountNamesIn, NO_LEDGER, withSpaceIdentity, type GardenLedger } from './identities';
import type { ReadSpacesCall } from './space-identity';

/**
 * The whole of the complaint, against a real database: a gardener who set up
 * with no network at all does not have a garden that exists on one handset
 * forever.
 *
 * Nothing here is stood in for on the database side. The migrations are applied
 * to an in-process PostgreSQL, `create_garden` is the real function, the read
 * runs as the signed-in role under the real row level security, and the garden
 * is counted in `garden_spaces`. What stands in for a device is a variable,
 * which is what makes the ledger meaningful.
 *
 * The app's own path is what is driven: `catchUpGarden` is the whole of it, and
 * `garden/catch-up.test.ts` is where the same function is pushed against every
 * way one garden could become two. This is the proof that it works against the
 * real function and the real policies, which a stand-in cannot give.
 */

/** The crop this project has published, which is the only one these gardens plant. */
const RADISH: CropRecord = curatedCrop('radish');
const CROPS: ReadonlyMap<string, CropRecord> = new Map([[RADISH.slug, RADISH]]);

/**
 * A real derived cell, taken off the seeded season.
 *
 * The guarded cell rather than the measured one, which the catch-up would send.
 * Nothing here reads a frost date; what the recognising read reads is
 * `cell_key`, and the terrain guard leaves that alone.
 */
const CELL: ClimateCell = loadSeason().climate;

/** The probe database, as the type its own constructor answers with. */
type ProbeDatabase = Awaited<ReturnType<typeof createProbeDatabase>>;

/** One garden of one bed, holding one radish the gardener sowed at setting up. */
function spaceOf(id: string, name: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name,
    containers: [{ id: `${id}-bed`, label: 'one raised bed' }],
    plantings: [{ id: `${id}-radish`, container: `${id}-bed`, crop: RADISH.slug }],
  });
}

/** Becomes the signed-in gardener, which is who every call is made as. */
async function signIn(db: ProbeDatabase, profile: string): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${profile}', false);`);
  await db.exec(`SET ROLE authenticated;`);
}

/** The gardeners the probe database was seeded with, in a fixed order. */
async function gardeners(db: ProbeDatabase): Promise<readonly string[]> {
  const rows = await db.query<{ id: string }>(`SELECT id::text AS id FROM profiles ORDER BY id;`);
  return rows.rows.map((row) => row.id);
}

/** `create_garden`, called the way the phone calls it. */
function createGardenOver(db: ProbeDatabase): CreateGardenCall {
  return async (garden) => {
    const rows = await db.query<{ minted: unknown }>(`SELECT create_garden($1::jsonb) AS minted;`, [
      JSON.stringify(garden),
    ]);
    return { data: rows.rows[0]?.minted ?? null, error: null };
  };
}

/** `add_space`, called the way the phone calls it. */
function addSpaceOver(db: ProbeDatabase): AddSpaceCall {
  return async (space) => {
    const rows = await db.query<{ minted: unknown }>(`SELECT add_space($1::jsonb) AS minted;`, [
      JSON.stringify(space),
    ]);
    return { data: rows.rows[0]?.minted ?? null, error: null };
  };
}

/**
 * The read the catch-up makes, as SQL that answers in PostgREST's own shape.
 *
 * The same read adding a plant makes, because recognising a space is one
 * question with one answer. It runs as the signed-in role, so the read policies
 * are what decide which rows it can see rather than this query.
 */
function readSpacesOver(db: ProbeDatabase): ReadSpacesCall {
  return async () => {
    const rows = await db.query<Record<string, unknown>>(
      `SELECT s.id::text AS id, s.name, s.exposure::text AS exposure,
              s.placement::text AS placement,
              jsonb_build_object(
                'id', l.id::text, 'climate_cell_key', l.climate_cell_key) AS locations,
              coalesce((SELECT jsonb_agg(jsonb_build_object(
                          'id', c.id::text, 'kind', c.kind::text, 'label', c.label))
                        FROM containers c WHERE c.garden_space_id = s.id), '[]'::jsonb) AS containers
         FROM garden_spaces s
         JOIN locations l ON l.id = s.location_id
        WHERE s.archived_at IS NULL;`,
    );
    return { data: rows.rows, error: null };
  };
}

/** A device that holds a ledger, and hands it to the catch-up the way the app does. */
interface Device {
  readonly steps: CatchUpSteps;
  /** What the ledger holds now, which a reinstall is the emptying of. */
  held: () => GardenLedger;
}

/** One phone, with the database calls behind it. */
function deviceOver(db: ProbeDatabase): Device {
  let ledger: GardenLedger = NO_LEDGER;
  return {
    steps: {
      readIdentities: () => Promise.resolve(ledger.spaces),
      readAccountNames: () => Promise.resolve(accountNamesIn(ledger)),
      readSpaces: readSpacesOver(db),
      createGarden: createGardenOver(db),
      addSpace: addSpaceOver(db),
      remember: (spaceId: string, minted: MintedGarden) => {
        ledger = withSpaceIdentity(ledger, spaceId, minted);
        return Promise.resolve();
      },
    },
    held: () => ledger,
  };
}

/** How many spaces of that name the signed-in gardener owns. */
async function spacesNamed(db: ProbeDatabase, name: string): Promise<number> {
  const rows = await db.query<{ held: string }>(
    `SELECT count(*)::text AS held FROM garden_spaces WHERE name = $1;`,
    [name],
  );
  return Number(rows.rows[0]?.held ?? '0');
}

/** How many places the signed-in gardener owns, which is what must not grow. */
async function placesHeld(db: ProbeDatabase): Promise<number> {
  const rows = await db.query<{ held: string }>(`SELECT count(*)::text AS held FROM locations;`);
  return Number(rows.rows[0]?.held ?? '0');
}

/** How many plants stand in the spaces of that name. */
async function plantsIn(db: ProbeDatabase, name: string): Promise<number> {
  const rows = await db.query<{ held: string }>(
    `SELECT count(*)::text AS held
       FROM plantings p JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.name = $1;`,
    [name],
  );
  return Number(rows.rows[0]?.held ?? '0');
}

/**
 * The cell row the account ended up holding, as the columns a write states.
 *
 * Read back as the same shape the write sends so the two can be compared whole,
 * rather than one figure at a time: what has to hold is that every number the
 * catch-up was handed is the number the account records, with nothing rounded,
 * re-derived or filled in on the way.
 */
async function storedCell(db: ProbeDatabase, cellKey: string): Promise<unknown> {
  const rows = await db.query<{ cell: unknown }>(
    // The instant is rendered the way the write states it, because Postgres
    // renders a timestamp with its own offset and this comparison is about the
    // figures rather than about two spellings of one moment.
    `SELECT to_jsonb(c) - 'created_at'
            || jsonb_build_object('computed_at', to_char(
                 c.computed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) AS cell
       FROM climate_cells c WHERE cell_key = $1;`,
    [cellKey],
  );
  return rows.rows[0]?.cell ?? null;
}

/** The garden the catch-up is handed, which is what the season holds. */
function gardenOf(spaces: readonly GardenSpace[]): {
  readonly spaces: readonly GardenSpace[];
  readonly cell: ClimateCell;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly timeBudget: 'thirty_minutes';
} {
  return { spaces, cell: CELL, crops: CROPS, timeBudget: 'thirty_minutes' };
}

let db: ProbeDatabase;
let gardenerA: string;
let gardenerB: string;

beforeAll(async () => {
  db = await createProbeDatabase();
  const [first, second] = await gardeners(db);
  if (first === undefined || second === undefined) {
    throw new Error('The probe database seeds two gardeners; it seeded fewer.');
  }
  gardenerA = first;
  gardenerB = second;
});

describe('a garden built with no network', () => {
  it('reaches the account once the network comes back, whole', async () => {
    const space = spaceOf('space-caught-up', 'The bed built on a train');
    await signIn(db, gardenerA);
    const device = deviceOver(db);

    const outcome = await catchUpGarden(device.steps, gardenOf([space]));

    expect(outcome.written).toStrictEqual([space.id]);
    expect(await spacesNamed(db, space.name)).toBe(1);
    expect(await plantsIn(db, space.name)).toBe(1);
    // And what the account calls it is written down, so nothing asks again.
    expect(Object.keys(device.held().spaces)).toStrictEqual([space.id]);
    expect(Object.keys(device.held().spaces[space.id]?.containers ?? {})).toStrictEqual([
      `${space.id}-bed`,
    ]);
  });

  it('records the cell it was handed, with nothing worked out again on the way', async () => {
    const space = spaceOf('space-measured', 'The bed with a measurement');
    await signIn(db, gardenerA);

    await catchUpGarden(deviceOver(db).steps, gardenOf([space]));

    const held = await storedCell(db, CELL.cell_key);
    const sent = climateCellColumns(CELL);
    expect(held).toMatchObject({ ...sent, computed_at: new Date(sent.computed_at).toISOString() });
  });

  it('is still one garden after the catch-up runs again', async () => {
    const space = spaceOf('space-run-again', 'The bed asked for twice');
    await signIn(db, gardenerA);
    const device = deviceOver(db);

    await catchUpGarden(device.steps, gardenOf([space]));
    const second = await catchUpGarden(device.steps, gardenOf([space]));

    expect(second).toStrictEqual({ written: [], linked: [], waiting: [] });
    expect(await spacesNamed(db, space.name)).toBe(1);
  });

  it('is still one garden when two runs are asked for at once', async () => {
    const space = spaceOf('space-at-once', 'The bed asked for twice at once');
    await signIn(db, gardenerA);
    const device = deviceOver(db);

    await Promise.all([
      catchUpGarden(device.steps, gardenOf([space])),
      catchUpGarden(device.steps, gardenOf([space])),
    ]);

    expect(await spacesNamed(db, space.name)).toBe(1);
  });

  it('is still one garden when the handset lost the answer to a write that landed', async () => {
    const space = spaceOf('space-answer-lost', 'The bed whose answer was lost');
    await signIn(db, gardenerB);
    // The write landed and the answer never arrived, so the rows are there and
    // the ledger is empty. This is the case a blind retry would double.
    await createGardenOver(db)(newGarden({ space, cell: CELL, crops: CROPS }));
    const device = deviceOver(db);

    const outcome = await catchUpGarden(device.steps, gardenOf([space]));

    expect(outcome).toStrictEqual({ written: [], linked: [space.id], waiting: [] });
    expect(await spacesNamed(db, space.name)).toBe(1);
  });

  it('settles a handset holding two gardens one at a time', async () => {
    const first = spaceOf('space-two-a', 'The first bed of two');
    const second = spaceOf('space-two-b', 'The second bed of two');
    await signIn(db, gardenerB);
    const device = deviceOver(db);

    const outcome = await catchUpGarden(device.steps, gardenOf([first, second]));

    expect([...outcome.written].sort()).toStrictEqual([first.id, second.id].sort());
    expect(await spacesNamed(db, first.name)).toBe(1);
    expect(await spacesNamed(db, second.name)).toBe(1);
  });

  it('hands over one place however many beds the handset held', async () => {
    // Three beds and one town, which is what the gardener typed once. The first
    // bed of the run makes the place and the two after it join it, so the
    // account ends up with the place the product itself never asks for twice.
    await signIn(db, gardenerA);
    const before = await placesHeld(db);
    const beds = ['one', 'two', 'three'].map((which) =>
      spaceOf(`space-three-${which}`, `Bed ${which} of three`),
    );

    const outcome = await catchUpGarden(deviceOver(db).steps, gardenOf(beds));

    expect([...outcome.written].sort()).toStrictEqual(beds.map((bed) => bed.id).sort());
    for (const bed of beds) expect(await spacesNamed(db, bed.name)).toBe(1);
    expect(await placesHeld(db)).toBe(before + 1);
  });
});
