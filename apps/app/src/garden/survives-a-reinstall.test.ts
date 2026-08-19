import type { CropRecord } from '@trellis/crop-schema/pure';
import { createProbeDatabase } from '@trellis/db';
import type { MintedGarden } from '@trellis/db/garden';
import type { ClimateCell, GardenSpace } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { mintedIn, writeGarden, type CreateGardenCall } from '../onboarding/publish';
import { plantingFor } from './add-planting';
import {
  accountNamesIn,
  NO_LEDGER,
  withSpaceIdentity,
  type GardenIdentities,
  type GardenLedger,
} from './identities';
import { curatedCrop, gardenSpaceOf } from './garden.test-helper';
import {
  publishPlantings,
  type AddPlantingCall,
  type PlantingWriteSteps,
} from './publish-planting';
import type { ReadSpacesCall } from './space-identity';

/**
 * The whole of the complaint, against a real database: a plant added after
 * setting up is still there when the phone is not.
 *
 * Nothing here is stood in for on the database side. The migrations are applied
 * to an in-process PostgreSQL, `create_garden` and `add_planting` are the real
 * functions, the reads run as the signed-in role under the real row level
 * security, and the plant is read back out of `plantings`. What stands in for a
 * device is a variable, which is what makes throwing it away meaningful: the
 * ledger and the season are the only things a reinstall takes, and the plant has
 * to survive both going.
 *
 * The app's own path is what is driven. `plantingFor` decides the planting,
 * `writeGarden` and `publishPlantings` are the two writes, and `link-space.ts`
 * is what finds a garden written before the identities existed. Nothing here
 * restates a rule any of them holds.
 */

/** The day the plant is added, which is the one date the assertions read. */
const TODAY = '2026-08-18';

/** The bed both gardens below are one raised bed of. */
const CONTAINER_LABEL = 'one raised bed';

/** The crop this project has published, which is the only one either garden plants. */
const RADISH: CropRecord = curatedCrop('radish');

/** The curated record behind it, keyed the way both writes take it. */
const CROPS: ReadonlyMap<string, CropRecord> = new Map([[RADISH.slug, RADISH]]);

/**
 * A real derived cell, taken off the seeded season.
 *
 * The guarded cell rather than the measured one, which onboarding would send.
 * Nothing here reads a frost date; what both halves read is `cell_key`, and the
 * terrain guard leaves that alone.
 */
const CELL: ClimateCell = loadSeason().climate;

/** The probe database, as the type its own constructor answers with. */
type ProbeDatabase = Awaited<ReturnType<typeof createProbeDatabase>>;

/** One garden of one bed, holding one radish the gardener sowed at setting up. */
function spaceOf(id: string, name: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name,
    containers: [{ id: `${id}-bed`, label: CONTAINER_LABEL }],
    plantings: [{ id: `${id}-radish`, container: `${id}-bed`, crop: RADISH.slug }],
  });
}

/** Becomes the signed-in gardener, which is who both writes are made as. */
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

/** `add_planting`, called the way the phone calls it, answering as it does. */
function addPlantingOver(db: ProbeDatabase): AddPlantingCall {
  return async (planting) => {
    const rows = await db.query<{ minted: string }>(
      `SELECT add_planting($1::jsonb)::text AS minted;`,
      [JSON.stringify(planting)],
    );
    return { data: rows.rows[0]?.minted ?? null, error: null };
  };
}

/**
 * The read the link makes, as SQL that answers in PostgREST's own shape.
 *
 * An embedded parent comes back as an object and an embedded child as an array,
 * which is what `readOwnSpaces` asks Supabase for and what `heldSpacesFrom`
 * parses. It runs as the signed-in role, so the read policies are what decide
 * which rows it can see rather than this query.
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

/** A device that holds a ledger, and hands it to the write the way the app does. */
interface Device {
  readonly steps: PlantingWriteSteps;
  /** What the ledger holds now, which a reinstall is the emptying of. */
  held: () => GardenIdentities;
  /** Throws the ledger away, which is what a reinstall does to it. */
  reinstall: () => void;
}

/** One phone, with the two database calls behind it. */
function deviceOver(db: ProbeDatabase): Device {
  let ledger: GardenLedger = NO_LEDGER;
  return {
    steps: {
      readIdentities: () => Promise.resolve(ledger.spaces),
      readAccountNames: () => Promise.resolve(accountNamesIn(ledger)),
      readSpaces: readSpacesOver(db),
      addPlanting: addPlantingOver(db),
      remember: (spaceId: string, minted: MintedGarden) => {
        ledger = withSpaceIdentity(ledger, spaceId, minted);
        return Promise.resolve();
      },
    },
    held: () => ledger.spaces,
    reinstall: () => {
      ledger = NO_LEDGER;
    },
  };
}

/** How many plantings that space holds, and how many of them arrived today. */
async function plantingsIn(db: ProbeDatabase, spaceName: string): Promise<readonly string[]> {
  const rows = await db.query<{ day: string }>(
    `SELECT p.stage_entered_at::date::text AS day
       FROM plantings p
       JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.name = $1
      ORDER BY day;`,
    [spaceName],
  );
  return rows.rows.map((row) => row.day);
}

/** The plant the gardener adds, decided by the app's own rule. */
function plantAddedTo(space: GardenSpace): ReturnType<typeof plantingFor> {
  return plantingFor({ space, crop: RADISH, struggle: null, today: TODAY });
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

describe('a plant added after setting up', () => {
  it('is in the database when the device copy is gone', async () => {
    const space = spaceOf('space-added-today', 'The bed set up today');
    await signIn(db, gardenerA);

    // Setting up, exactly as the flow does it: the garden is written and what
    // the function minted is written down beside it.
    const written = await writeGarden(createGardenOver(db), { space, cell: CELL, crops: CROPS });
    const minted = mintedIn(written);
    if (minted === null) throw new Error('create_garden answered with no identities.');

    const device = deviceOver(db);
    await device.steps.remember(space.id, minted);

    const planting = plantAddedTo(space);
    if (planting === null) throw new Error('No container in that bed could hold a radish.');
    const outcome = await publishPlantings(device.steps, {
      space,
      cellKey: CELL.cell_key,
      plantings: [planting],
      crops: CROPS,
    });

    expect(outcome).toStrictEqual({ kind: 'written', count: 1 });

    // The reinstall. Everything the phone knew is gone: the ledger, and with it
    // the season the app draws its garden from.
    device.reinstall();
    expect(device.held()).toStrictEqual(NO_LEDGER.spaces);

    // The bed holds both, in the order the query sorts them: the one added
    // today, which before this could never have got here, and the radish sown
    // at setting up.
    expect(await plantingsIn(db, space.name)).toStrictEqual([TODAY, '2027-04-14']);
  });

  it('reaches a garden written before any identities were handed back', async () => {
    const space = spaceOf('space-written-earlier', 'The bed set up last week');
    await signIn(db, gardenerB);

    // The old build: the garden reached the database and the phone kept nothing
    // at all about it, which is every garden made before this version.
    await writeGarden(createGardenOver(db), { space, cell: CELL, crops: CROPS });

    const device = deviceOver(db);
    expect(device.held()).toStrictEqual(NO_LEDGER.spaces);

    const planting = plantAddedTo(space);
    if (planting === null) throw new Error('No container in that bed could hold a radish.');
    const outcome = await publishPlantings(device.steps, {
      space,
      cellKey: CELL.cell_key,
      plantings: [planting],
      crops: CROPS,
    });

    expect(outcome).toStrictEqual({ kind: 'written', count: 1 });
    expect(await plantingsIn(db, space.name)).toStrictEqual([TODAY, '2027-04-14']);

    // And what it learned is written down, so the space is asked for once and
    // the ledger answers every time after that.
    expect(Object.keys(device.held())).toStrictEqual([space.id]);
    expect(Object.keys(device.held()[space.id]?.containers ?? {})).toStrictEqual([
      `${space.id}-bed`,
    ]);
  });

  it('stays on the device when no space in the database can be recognised', async () => {
    // A garden the database has never heard of, which is what a gardener whose
    // setting up never reached the network has. Nothing is guessed at, and the
    // plant is in their own garden either way.
    const space = spaceOf('space-never-written', 'The bed nothing wrote');
    await signIn(db, gardenerA);

    const device = deviceOver(db);
    const planting = plantAddedTo(space);
    if (planting === null) throw new Error('No container in that bed could hold a radish.');
    const outcome = await publishPlantings(device.steps, {
      space,
      cellKey: CELL.cell_key,
      plantings: [planting],
      crops: CROPS,
    });

    expect(outcome.kind).toBe('not-written');
    expect(outcome.count).toBe(0);
    expect(await plantingsIn(db, space.name)).toStrictEqual([]);
  });
});
