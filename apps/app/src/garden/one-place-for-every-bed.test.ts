import type { CropRecord } from '@trellis/crop-schema/pure';
import { createProbeDatabase } from '@trellis/db';
import type { MintedGarden } from '@trellis/db/garden';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  type ClimateCell,
  type GardenSpace,
  type TimeInvestment,
} from '@trellis/domain';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../day/season';
import {
  mintedIn,
  writeGarden,
  writeSpace,
  type AddSpaceCall,
  type CreateGardenCall,
  type GardenWriteOutcome,
} from '../onboarding/publish';

import { curatedCrop, gardenSpaceOf } from './garden.test-helper';
import {
  NO_LEDGER,
  placeFor,
  withSpaceIdentity,
  type GardenIdentities,
  type GardenLedger,
} from './identities';

/**
 * A gardener with three beds has one place, against a real database.
 *
 * Setting up and adding a bed were one write until now, and `create_garden`
 * mints a `locations` row on every call, so a gardener who added their beds one
 * at a time ended up with a row per bed for the town they typed once. Nothing
 * on any screen was wrong about it, because every read takes the place off a
 * space, which is why counting the rows is the only thing that could have said
 * so. This counts them.
 *
 * Nothing is stood in for on the database side. The migrations are applied to
 * an in-process PostgreSQL, `create_garden` and `add_space` are the real
 * functions, every call is made as the signed-in role under the real row level
 * security, and the rows are counted where they land. What stands in for a
 * device is a variable.
 *
 * The app's own path is what is driven: `writeGarden` is setting up's write,
 * `placeFor` is what the ledger can say about where the garden is, and
 * `writeSpace` is the write a bed takes when it can say. That is the decision
 * `handOver` in `apps/app/src/onboarding/use-onboarding.ts` makes, and nothing
 * here restates a rule either of them holds.
 */

/** The crop this project has published, which is the only one any bed plants. */
const RADISH: CropRecord = curatedCrop('radish');

/** The curated record behind it, keyed the way both writes take it. */
const CROPS: ReadonlyMap<string, CropRecord> = new Map([[RADISH.slug, RADISH]]);

/**
 * The week the gardener said they have, which setting up writes with the garden.
 *
 * The band's own investment rather than three parts written out here, so the
 * garden below states exactly the week setting up's own sheet would have
 * written for it.
 */
const INVESTMENT: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes;

/** A real derived cell, taken off the seeded season rather than invented. */
const CELL: ClimateCell = loadSeason().climate;

/** The probe database, as the type its own constructor answers with. */
type ProbeDatabase = Awaited<ReturnType<typeof createProbeDatabase>>;

/** One bed with one radish in it, through the real schema. */
function bedOf(id: string, name: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name,
    containers: [{ id: `${id}-bed`, label: 'one raised bed' }],
    plantings: [{ id: `${id}-radish`, container: `${id}-bed`, crop: RADISH.slug }],
  });
}

/** Becomes the signed-in gardener, which is who every call below is made as. */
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

/**
 * `add_space`, called the way the phone calls it.
 *
 * The refusal is carried back rather than thrown, because that is what the
 * Supabase client does with one and what `writeSpace` reads.
 */
function addSpaceOver(db: ProbeDatabase): AddSpaceCall {
  return async (space) => {
    try {
      const rows = await db.query<{ minted: unknown }>(`SELECT add_space($1::jsonb) AS minted;`, [
        JSON.stringify(space),
      ]);
      return { data: rows.rows[0]?.minted ?? null, error: null };
    } catch (thrown) {
      return { data: null, error: { message: (thrown as Error).message } };
    }
  };
}

/** A phone: the ledger, and what a write leaves in it. */
interface Device {
  /** What the ledger holds now. */
  held: () => GardenLedger;
  /** Writes down what a write answered with, the way both flows do. */
  record: (space: GardenSpace, written: GardenWriteOutcome) => MintedGarden;
}

/** One phone, holding nothing at all. */
function deviceOf(): Device {
  let ledger: GardenLedger = NO_LEDGER;
  return {
    held: () => ledger,
    record: (space, written) => {
      const minted = mintedIn(written);
      if (minted === null) throw new Error('the write answered with no identities.');
      ledger = withSpaceIdentity(ledger, space.id, minted);
      return minted;
    },
  };
}

/** Sets a garden up the way onboarding does, and writes down what it was called. */
async function setUpGarden(
  db: ProbeDatabase,
  device: Device,
  space: GardenSpace,
): Promise<MintedGarden> {
  const written = await writeGarden(createGardenOver(db), {
    space,
    cell: CELL,
    crops: CROPS,
    timeInvestment: INVESTMENT,
  });
  return device.record(space, written);
}

/**
 * Describes one more bed the way the Garden tab's own flow does.
 *
 * The place comes off the ledger rather than being asked for or sent, which is
 * the whole of the change: `onboarding/carry-over.ts` never asks a gardener for
 * their town twice, and this never writes it twice either.
 */
async function describeAnotherBed(
  db: ProbeDatabase,
  device: Device,
  space: GardenSpace,
): Promise<GardenWriteOutcome> {
  const place = placeFor(device.held().spaces);
  if (place === null) throw new Error('This handset names no place a bed could join.');
  const written = await writeSpace(addSpaceOver(db), { space, location: place, crops: CROPS });
  if (written.kind === 'written') device.record(space, written);
  return written;
}

/** How many places the signed-in gardener owns. */
async function placesHeld(db: ProbeDatabase): Promise<number> {
  const rows = await db.query<{ held: string }>(`SELECT count(*)::text AS held FROM locations;`);
  return Number(rows.rows[0]?.held ?? '0');
}

/** The name of every live space the signed-in gardener owns, in the order they were added. */
async function bedsHeld(db: ProbeDatabase): Promise<readonly string[]> {
  const rows = await db.query<{ name: string }>(
    `SELECT name FROM garden_spaces WHERE archived_at IS NULL ORDER BY created_at, name;`,
  );
  return rows.rows.map((row) => row.name);
}

/** The places the gardener's live beds sit in, without repeats. */
async function placesTheBedsSitIn(db: ProbeDatabase): Promise<readonly string[]> {
  const rows = await db.query<{ id: string }>(
    `SELECT DISTINCT s.location_id::text AS id
       FROM garden_spaces s WHERE s.archived_at IS NULL;`,
  );
  return rows.rows.map((row) => row.id);
}

/** How many plants stand in the bed of that name. */
async function plantsIn(db: ProbeDatabase, name: string): Promise<number> {
  const rows = await db.query<{ held: string }>(
    `SELECT count(*)::text AS held
       FROM plantings p JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.name = $1;`,
    [name],
  );
  return Number(rows.rows[0]?.held ?? '0');
}

let db: ProbeDatabase;
let gardenerA: string;
let gardenerB: string;

/**
 * The ledger the first case left behind.
 *
 * Held across the cases below because each of them is a different question
 * about the one garden the first case built, and rebuilding it three times
 * would be three gardens rather than three questions.
 */
let ledgerAfterThreeBeds: GardenIdentities = NO_LEDGER.spaces;

beforeAll(async () => {
  db = await createProbeDatabase();
  const [first, second] = await gardeners(db);
  if (first === undefined || second === undefined) {
    throw new Error('The probe database seeds two gardeners; it seeded fewer.');
  }
  gardenerA = first;
  gardenerB = second;

  // The probe database seeds one garden per gardener, so the row level security
  // probes have something to be about. Neither is this file's, and every count
  // below is over the whole of a gardener's own rows, so both are put behind
  // their gardener the way a real one would be.
  await db.exec(`RESET ROLE;`);
  await db.exec(`UPDATE garden_spaces SET archived_at = now();`);
});

describe('a gardener who describes their beds one at a time', () => {
  it('ends up with three beds and the one place they typed', async () => {
    await signIn(db, gardenerA);
    // The probe database seeded this gardener a garden, and its place is still
    // here: archiving a bed does not retire the town it stands in. So what is
    // counted is what these three beds added to it.
    const before = await placesHeld(db);
    const phone = deviceOf();
    const first = bedOf('space-first', 'The bed the garden started as');
    const second = bedOf('space-second', 'The bed described next');
    const third = bedOf('space-third', 'The bed described after that');

    const garden = await setUpGarden(db, phone, first);
    expect((await describeAnotherBed(db, phone, second)).kind).toBe('written');
    expect((await describeAnotherBed(db, phone, third)).kind).toBe('written');
    ledgerAfterThreeBeds = phone.held().spaces;

    // Three beds, in the order the gardener described them, and one place. The
    // place count is the whole of the complaint: before `add_space` it was
    // three, one per bed, for the town they typed once.
    expect(await bedsHeld(db)).toStrictEqual([first.name, second.name, third.name]);
    expect(await placesHeld(db)).toBe(before + 1);

    // And it is the place setting up made rather than a fourth one nothing
    // drew, so the beds are joined to each other through the row the first of
    // them already sat in.
    expect(await placesTheBedsSitIn(db)).toStrictEqual([garden.location]);
  });

  it('gives each bed the containers and plants it was described with', async () => {
    // A bed that arrives as a name is not a bed. Every one of the three carries
    // its own raised bed and its own radish, which is what `add_space` writes
    // below the space and what sharing a place must not have flattened.
    await signIn(db, gardenerA);
    for (const name of await bedsHeld(db)) expect(await plantsIn(db, name)).toBe(1);
  });

  it('writes down the same place beside every bed it handed over', () => {
    // The ledger is what the next bed reads, so a bed that reached the account
    // records the place it joined as well as its own row. A ledger that
    // recorded only the first bed's would still work today and is worth ruling
    // out: it would leave the answer resting on one entry a lost read could
    // take away.
    const places = Object.values(ledgerAfterThreeBeds).map((minted) => minted.location);
    expect(places).toHaveLength(3);
    expect(new Set(places).size).toBe(1);
  });
});

describe('a bed with nowhere of its own to go', () => {
  it("is refused rather than attached to another gardener's place", async () => {
    // The place is real and it is the first gardener's. Nothing in the document
    // says whose it is, so the only thing refusing this is the function's own
    // ownership check, and the refusal reads the same as one for a place that
    // does not exist at all.
    const theirs = placeFor(ledgerAfterThreeBeds);
    if (theirs === null) throw new Error('The case above left no place to borrow.');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await signIn(db, gardenerB);
    const written = await writeSpace(addSpaceOver(db), {
      space: bedOf('space-borrowed', "The bed in another gardener's garden"),
      location: theirs,
      crops: CROPS,
    });

    expect(written.kind).toBe('not-written');
    expect(await bedsHeld(db)).toStrictEqual([]);
    warn.mockRestore();
  });

  it('is written a place of its own where the handset can name none', async () => {
    // A gardener whose handset has never been told what the account calls their
    // garden. There is nothing to join, so setting up's own write is what runs
    // and the bed arrives whole with a place behind it. That is the state a
    // garden written before any identities were kept is in, and it is why the
    // fallback is a route rather than a failure.
    await signIn(db, gardenerB);
    const phone = deviceOf();
    expect(placeFor(phone.held().spaces)).toBeNull();

    const bed = bedOf('space-unplaced', 'The bed on a handset that knows nothing');
    const minted = await setUpGarden(db, phone, bed);

    expect(await bedsHeld(db)).toStrictEqual([bed.name]);
    expect(await placesTheBedsSitIn(db)).toStrictEqual([minted.location]);
  });
});
