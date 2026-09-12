import type { CropRecord } from '@trellis/crop-schema/pure';
import { createProbeDatabase } from '@trellis/db';
import type { MintedGarden } from '@trellis/db/garden';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  type ClimateCell,
  type GardenSpace,
  type TimeInvestment,
} from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import {
  addSpaceOver,
  createGardenOver,
  gardeners,
  readSpacesOver,
  signIn,
  type ProbeDatabase,
} from '../garden/account-probe.test-helper';
import { catchUpGarden, type CatchUpSteps } from '../garden/catch-up';
import { curatedCrop, gardenSpaceOf } from '../garden/garden.test-helper';
import {
  accountNamesIn,
  NO_LEDGER,
  withSpaceIdentity,
  type GardenLedger,
} from '../garden/identities';
import type { SpaceIdentitySteps } from '../garden/space-identity';

import {
  performRemoval,
  THE_LAST_BED_STAYS,
  type RemovalCallAnswer,
  type RemovalGarden,
  type RemovalSteps,
} from './write';

/**
 * The whole of the captain's complaint, against a real database: a gardener who
 * set their garden up on the handset in front of them can take a bed, a
 * container or a plant out of it.
 *
 * Nothing here is stood in for on the database side. The migrations are applied
 * to an in-process PostgreSQL, `archive_garden_space`, `archive_container` and
 * `remove_planting` are the real functions from
 * `0037_before_something_is_gone.sql`, every call runs as the signed-in role
 * under the real row level security, and what is left behind is counted in
 * `garden_spaces`, `containers` and `plantings`. What stands in for a device is
 * a variable.
 *
 * **The instrument is the point of the file, so it is measured rather than
 * assumed.** All three functions declare their parameter as a `uuid` and the
 * phone keys its own garden on `space-<epoch>`, so a shim carrying a `$1::uuid`
 * would make the database accept the device's own identifier and every case
 * below would pass over an app that cannot delete anything. `account-probe.test-helper.ts`
 * states that rule where the calls are written, and the last case here proves it
 * bites by handing one of them exactly what the app used to send.
 *
 * The app's own path is what is driven: `performRemoval` is the whole of it, and
 * `removal/write.test.ts` is where the same function is pushed against every
 * shape of ledger and every answer a call can give. This is the proof that it
 * works against the real functions and the real policies, which a stand-in
 * cannot give.
 */

/** The one crop this project has published, which is all these gardens plant. */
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

/**
 * The day the gardener took the thing out, as the confirmation sends it.
 *
 * A fixed instant behind today, because `archive_container` and
 * `remove_planting` each refuse a day after today and a fixed instant is what
 * makes a run of these repeatable.
 */
const TAKEN_OUT_ON = '2026-08-18T09:00:00.000Z';

/** An identifier of exactly the shape the phone mints for a bed of its own. */
const A_DEVICE_IDENTIFIER = 'space-1755000000000';

/** What is said where a call threw something that is not an error. */
const NOT_AN_ERROR = 'The database answered with something I do not recognise.';

/** One garden space of two containers, with a radish standing in each. */
function spaceOf(id: string, name: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name,
    containers: [
      { id: `${id}-bed`, label: 'the raised bed' },
      { id: `${id}-trough`, label: 'the trough by the fence' },
    ],
    plantings: [
      { id: `${id}-bed-radish`, container: `${id}-bed`, crop: RADISH.slug },
      { id: `${id}-trough-radish`, container: `${id}-trough`, crop: RADISH.slug },
    ],
  });
}

/**
 * What one call answered, in the shape PostgREST resolves to.
 *
 * The database throws where PostgREST answers `{ error }`, and `answered` in
 * `write.ts` reads both as the same thing, so this puts the one into the shape
 * of the other rather than the rule learning a third way to fail.
 *
 * @param run - The call to make.
 * @returns Whatever came back.
 */
async function answeredBy(run: () => Promise<unknown>): Promise<RemovalCallAnswer> {
  try {
    await run();
    return { error: null };
  } catch (error: unknown) {
    return { error: { message: error instanceof Error ? error.message : NOT_AN_ERROR } };
  }
}

/**
 * A call a removal that takes one thing out never makes.
 *
 * Stated as a failure rather than filled in, because the four it stands for are
 * the account's alone: a removal reaching one of them is a removal that took the
 * wrong road, and a stub answering politely would hide that.
 *
 * @param name - What is being called.
 * @returns A call that refuses.
 */
function neverAsked(name: string): () => never {
  return () => {
    throw new Error(`Taking one thing out of a garden never calls ${name}.`);
  };
}

/** One phone, with the real database behind it. */
interface Handset {
  /** The four steps that name a bed, and the calls that take one out. */
  readonly steps: RemovalSteps;
  /** The same four, plus the two that put the garden on the account. */
  readonly catchUp: CatchUpSteps;
  /** What the ledger holds now. */
  held: () => GardenLedger;
  /** Empties it, which is the whole of what a reinstall does to it. */
  forget: () => void;
}

/**
 * One handset, holding a ledger the way the app holds one.
 *
 * The naming half is shared between the two sets of steps rather than written
 * twice, because it is one ledger: a garden the catch-up hands over is a garden
 * a removal can then name without asking, which is the ordinary case and the one
 * the captain's own handset was in.
 *
 * @param db - The probe database.
 * @returns The handset.
 */
function handsetOver(db: ProbeDatabase): Handset {
  let ledger: GardenLedger = NO_LEDGER;
  const naming: SpaceIdentitySteps = {
    readIdentities: () => Promise.resolve(ledger.spaces),
    readAccountNames: () => Promise.resolve(accountNamesIn(ledger)),
    readSpaces: readSpacesOver(db),
    remember: (spaceId: string, minted: MintedGarden) => {
      ledger = withSpaceIdentity(ledger, spaceId, minted);
      return Promise.resolve();
    },
  };
  return {
    catchUp: { ...naming, createGarden: createGardenOver(db), addSpace: addSpaceOver(db) },
    steps: {
      ...naming,
      archiveSpace: (space) =>
        answeredBy(async () => await db.query(`SELECT archive_garden_space($1);`, [space])),
      archiveContainer: (container, on) =>
        answeredBy(
          async () => await db.query(`SELECT archive_container($1, $2);`, [container, on]),
        ),
      removePlanting: (planting, on) =>
        answeredBy(async () => await db.query(`SELECT remove_planting($1, $2);`, [planting, on])),
      purgeAccount: neverAsked('purge_profile'),
      deleteIdentity: neverAsked('the engine'),
      leaveNote: neverAsked('leaveNote'),
      endSession: neverAsked('endSession'),
    },
    held: () => ledger,
    forget: () => {
      ledger = NO_LEDGER;
    },
  };
}

/** The garden a removal is handed, which is what the season holds. */
function gardenOf(spaces: readonly GardenSpace[]): RemovalGarden {
  return { spaces, cellKey: CELL.cell_key };
}

/**
 * The week every garden here was planned against.
 *
 * The band's own investment rather than three parts written out here, so a
 * garden handed over states exactly the week setting up would have written for
 * it.
 */
const INVESTMENT: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes;

/** The garden the catch-up is handed, which is the same one with its measurement. */
function toCatchUp(spaces: readonly GardenSpace[]): {
  readonly spaces: readonly GardenSpace[];
  readonly cell: ClimateCell;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly timeInvestment: TimeInvestment;
} {
  return { spaces, cell: CELL, crops: CROPS, timeInvestment: INVESTMENT };
}

/** Whether the account has put the bed of that name beyond reach. */
async function bedIsArchived(db: ProbeDatabase, name: string): Promise<boolean> {
  const rows = await db.query<{ archived: boolean }>(
    `SELECT (archived_at IS NOT NULL) AS archived FROM garden_spaces WHERE name = $1;`,
    [name],
  );
  return rows.rows[0]?.archived ?? false;
}

/**
 * Whether the account has put that container of that bed beyond reach.
 *
 * The bed is half the question rather than the label alone, because every garden
 * in this file labels its two containers the same way and they all belong to one
 * gardener: a read on the label alone would answer about whichever bed happened
 * to be written first.
 */
async function containerIsArchived(
  db: ProbeDatabase,
  space: string,
  label: string,
): Promise<boolean> {
  const rows = await db.query<{ archived: boolean }>(
    `SELECT (c.archived_at IS NOT NULL) AS archived
       FROM containers c JOIN garden_spaces s ON s.id = c.garden_space_id
      WHERE c.label = $1 AND s.name = $2;`,
    [label, space],
  );
  return rows.rows[0]?.archived ?? false;
}

/** What the account holds each plant of that bed as, by the label it stands in. */
async function statusesIn(db: ProbeDatabase, name: string): Promise<readonly string[]> {
  const rows = await db.query<{ label: string; status: string }>(
    `SELECT c.label AS label, p.status::text AS status
       FROM plantings p
       JOIN containers c ON c.id = p.container_id
       JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.name = $1
      ORDER BY c.label;`,
    [name],
  );
  return rows.rows.map((row) => `${row.label}: ${row.status}`);
}

let db: ProbeDatabase;
let gardener: string;

beforeAll(async () => {
  db = await createProbeDatabase();
  const [first] = await gardeners(db);
  if (first === undefined) {
    throw new Error('The probe database seeds a gardener; it seeded none.');
  }
  gardener = first;
});

describe('taking something out of a garden set up on this handset', () => {
  it('puts the bed beyond reach on the account, under the name the account minted', async () => {
    const going = spaceOf('space-1755000000001', 'The bed that goes');
    const staying = spaceOf('space-1755000000002', 'The bed that stays');
    await signIn(db, gardener);
    const handset = handsetOver(db);
    await catchUpGarden(handset.catchUp, toCatchUp([going, staying]));

    const outcome = await performRemoval(
      handset.steps,
      { kind: 'space', spaceId: going.id },
      gardenOf([going, staying]),
      TAKEN_OUT_ON,
    );

    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: [] });
    expect(await bedIsArchived(db, going.name)).toBe(true);
    expect(await bedIsArchived(db, staying.name)).toBe(false);
    // And the case is worth making, which is the whole of what the defect was:
    // the account calls that bed something the handset never minted, so a
    // removal that sent the device's own identifier reached nothing at all.
    expect(handset.held().spaces[going.id]?.space).not.toBe(going.id);
  });

  it('takes the container out and the plants standing in it with it', async () => {
    const space = spaceOf('space-1755000000003', 'The bed a trough came out of');
    await signIn(db, gardener);
    const handset = handsetOver(db);
    await catchUpGarden(handset.catchUp, toCatchUp([space]));

    const outcome = await performRemoval(
      handset.steps,
      { kind: 'container', spaceId: space.id, containerId: `${space.id}-trough` },
      gardenOf([space]),
      TAKEN_OUT_ON,
    );

    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: [] });
    expect(await containerIsArchived(db, space.name, 'the trough by the fence')).toBe(true);
    expect(await statusesIn(db, space.name)).toStrictEqual([
      'the raised bed: active',
      'the trough by the fence: removed',
    ]);
  });

  it('takes one plant out and leaves the bed it stood in alone', async () => {
    const space = spaceOf('space-1755000000004', 'The bed a radish came out of');
    await signIn(db, gardener);
    const handset = handsetOver(db);
    await catchUpGarden(handset.catchUp, toCatchUp([space]));

    const outcome = await performRemoval(
      handset.steps,
      { kind: 'planting', spaceId: space.id, plantingId: `${space.id}-trough-radish` },
      gardenOf([space]),
      TAKEN_OUT_ON,
    );

    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: [] });
    expect(await statusesIn(db, space.name)).toStrictEqual([
      'the raised bed: active',
      'the trough by the fence: removed',
    ]);
    expect(await bedIsArchived(db, space.name)).toBe(false);
  });

  it('names the bed by asking, on a handset that has forgotten what it minted', async () => {
    const going = spaceOf('space-1755000000005', 'The bed that came back');
    const staying = spaceOf('space-1755000000006', 'The bed beside the one that came back');
    await signIn(db, gardener);
    const handset = handsetOver(db);
    await catchUpGarden(handset.catchUp, toCatchUp([going, staying]));
    // A reinstall: the account holds the whole garden and this handset holds
    // nothing at all that says what it calls any of it.
    handset.forget();

    const outcome = await performRemoval(
      handset.steps,
      { kind: 'space', spaceId: going.id },
      gardenOf([going, staying]),
      TAKEN_OUT_ON,
    );

    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: [] });
    expect(await bedIsArchived(db, going.name)).toBe(true);
    expect(await bedIsArchived(db, staying.name)).toBe(false);
    // And what it learned is written down, so the next act asks nothing.
    expect(handset.held().spaces[going.id]?.space).toBeDefined();
  });

  it('refuses the only garden space the season holds, and tells the account nothing', async () => {
    const only = spaceOf('space-1755000000007', 'The only bed there is');
    await signIn(db, gardener);
    const handset = handsetOver(db);
    await catchUpGarden(handset.catchUp, toCatchUp([only]));

    const outcome = await performRemoval(
      handset.steps,
      { kind: 'space', spaceId: only.id },
      gardenOf([only]),
      TAKEN_OUT_ON,
    );

    expect(outcome).toStrictEqual({ kind: 'failed', reason: THE_LAST_BED_STAYS });
    // The judgement is about the garden this handset holds, which is the one
    // the gardener is looking at, and `archive_garden_space` would have honoured
    // the act either way: it checks the caller, the ownership and whether the
    // bed has already gone, and refuses nothing else.
    // So the bed is still there because the app refused, and for no other
    // reason. `archive_container` beside it refuses its own last container by
    // name, which is why a container is not asked this question at all.
    expect(await bedIsArchived(db, only.name)).toBe(false);
  });
});

describe('the identifiers these calls are made with', () => {
  it('refuses the identifier the phone mints, which is what the defect was', async () => {
    await signIn(db, gardener);
    const handset = handsetOver(db);

    const answer = await handset.steps.archiveSpace(A_DEVICE_IDENTIFIER);

    // The cast in front of the function's own body, before the ownership guard
    // it never reached. This is the instrument's own guard: a `$1::uuid` in the
    // shims above would swallow it, and every case in this file would then pass
    // over an app that cannot delete anything.
    expect(answer.error?.message).toMatch(/invalid input syntax for type uuid/);
  });
});
