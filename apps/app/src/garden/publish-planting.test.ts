import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden, NewPlantingInSpace } from '@trellis/db/garden';
import type { GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { curatedCrop, gardenSpaceOf } from './garden.test-helper';
import {
  accountNamesIn,
  NO_LEDGER,
  withSpaceIdentity,
  type GardenIdentities,
  type GardenLedger,
} from './identities';
import type { HeldSpace } from './link-space';
import { publishPlantings, type PlantingWriteSteps } from './publish-planting';

/**
 * What the write does when the network, the ledger or the database will not
 * play, which is the half a database cannot demonstrate.
 *
 * `survives-a-reinstall.test.ts` drives the happy path against a real
 * PostgreSQL. This is the other side: that the ledger is read before anything is
 * asked, that what a link learns is written down, that a refusal stops the run
 * and says how much of it landed, and that nothing here ever throws. The last is
 * the load-bearing one, because this runs after the gardener has already left
 * the screen and an exception would have nowhere to go.
 */

/** The crop both plants below are, which is one this project publishes. */
const RADISH: CropRecord = curatedCrop('radish');

/** The curated record behind it, keyed the way the write takes it. */
const CROPS: ReadonlyMap<string, CropRecord> = new Map([[RADISH.slug, RADISH]]);

/** The cell the garden sits in, which is what names it in a read. */
const CELL_KEY = '44.98,-93.26';

/** One garden of one bed, holding two plants the gardener has just ticked. */
const SPACE: GardenSpace = gardenSpaceOf({
  id: 'space-1',
  name: 'One raised bed',
  containers: [{ id: 'space-1-bed', kind: 'raised_bed', label: 'one raised bed' }],
  plantings: [
    { id: 'space-1-radish', container: 'space-1-bed', crop: RADISH.slug },
    { id: 'space-1-radish-2', container: 'space-1-bed', crop: RADISH.slug },
  ],
});

/** The plants and everything needed to say where they go. */
const GARDEN = {
  space: SPACE,
  cellKey: CELL_KEY,
  plantings: SPACE.plantings,
  crops: CROPS,
};

/** What the database calls that bed. */
const CONTAINER_ROW = '0f5f4d4a-0000-4000-8000-000000000002';

/** What the database calls that space and its bed. */
/** What the database calls the place that bed sits in. */
const PLACE_ROW = '0f5f4d4a-0000-4000-8000-000000000003';

/** What the database calls each plant it is handed, one identity per send. */
const PLANTING_ROW_PREFIX = '0f5f4d4a-0000-4000-8000-00000000001';

/** Both plants, under the device's own names for them, once both have landed. */
const PLANTING_ROWS = {
  'space-1-radish': `${PLANTING_ROW_PREFIX}1`,
  'space-1-radish-2': `${PLANTING_ROW_PREFIX}2`,
};

const MINTED: MintedGarden = {
  space: '0f5f4d4a-0000-4000-8000-000000000001',
  location: PLACE_ROW,
  containers: { 'space-1-bed': CONTAINER_ROW },
};

/** The same space, as the row a read would answer with. */
const HELD: HeldSpace = {
  id: MINTED.space,
  name: SPACE.name,
  exposure: SPACE.exposure,
  placement: SPACE.placement,
  locations: { id: PLACE_ROW, climate_cell_key: CELL_KEY },
  containers: [{ id: CONTAINER_ROW, kind: 'raised_bed', label: 'one raised bed' }],
};

/** What one run of the write did, so a test can read both halves of it. */
interface Run {
  readonly steps: PlantingWriteSteps;
  /** Every planting the database was handed, in the order it was handed them. */
  readonly sent: NewPlantingInSpace[];
  /** How many times the gardener's own spaces were asked for. */
  reads: () => number;
  /** What the ledger holds afterwards. */
  learned: () => GardenIdentities;
}

/** What one of the calls should answer with. */
interface Answers {
  readonly identities?: GardenLedger;
  readonly held?: readonly HeldSpace[];
  /** What `add_planting` says, by how many plants have already gone. */
  readonly refuseAfter?: number;
  readonly readThrows?: boolean;
}

/** A phone with the three answers below it. */
function runOver(answers: Answers): Run {
  const sent: NewPlantingInSpace[] = [];
  let ledger = answers.identities ?? NO_LEDGER;
  let reads = 0;
  return {
    sent,
    reads: () => reads,
    learned: () => ledger.spaces,
    steps: {
      readIdentities: () => Promise.resolve(ledger.spaces),
      readAccountNames: () => Promise.resolve(accountNamesIn(ledger)),
      readSpaces: () => {
        reads += 1;
        if (answers.readThrows === true)
          return Promise.reject(new Error('the network is not there'));
        return Promise.resolve({ data: answers.held ?? [], error: null });
      },
      addPlanting: (planting) => {
        if (sent.length === answers.refuseAfter) {
          return Promise.resolve({
            data: null,
            error: { message: 'that space holds no such container' },
          });
        }
        sent.push(planting);
        // The identity the function minted, which is what a count changed on
        // this plant afterwards is written by.
        return Promise.resolve({ data: `${PLANTING_ROW_PREFIX}${sent.length}`, error: null });
      },
      remember: (spaceId, minted) => {
        ledger = withSpaceIdentity(ledger, spaceId, minted);
        return Promise.resolve();
      },
    },
  };
}

describe('publishPlantings', () => {
  it('sends every plant, and asks for nothing when the ledger already answers', async () => {
    const run = runOver({ identities: withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED) });

    const outcome = await publishPlantings(run.steps, GARDEN);

    expect(outcome).toStrictEqual({ kind: 'written', count: 2 });
    expect(run.sent.map((planting) => planting.garden_space_id)).toStrictEqual([
      MINTED.space,
      MINTED.space,
    ]);
    // The ledger is what `create_garden` said when it wrote the rows, so there
    // is nothing to ask and nothing to work out.
    expect(run.reads()).toBe(0);
  });

  it('asks the database to name a space it has never been told about, once', async () => {
    const run = runOver({ held: [HELD] });

    const outcome = await publishPlantings(run.steps, GARDEN);

    expect(outcome).toStrictEqual({ kind: 'written', count: 2 });
    expect(run.reads()).toBe(1);
    // What the link learned about the space, and what each plant turned out to
    // be called. The second is the only moment either is ever said, because
    // `add_planting` answers with the row it wrote and nothing on a handset
    // could work it out.
    expect(run.learned()).toStrictEqual({
      [SPACE.id]: { ...MINTED, plantings: PLANTING_ROWS },
    });
  });

  it('writes down what each plant it sent turned out to be called', async () => {
    const run = runOver({ identities: withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED) });

    await publishPlantings(run.steps, GARDEN);

    // It is the identity a count changed on that group is written by, and the
    // ledger is where it is kept. The space it was already told about is
    // untouched beside it.
    expect(run.learned()).toStrictEqual({
      [SPACE.id]: { ...MINTED, plantings: PLANTING_ROWS },
    });
  });

  it('leaves the ledger alone when no plant landed at all', async () => {
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED),
      refuseAfter: 0,
    });

    await publishPlantings(run.steps, GARDEN);

    expect(run.learned()).toStrictEqual({ [SPACE.id]: MINTED });
  });

  it('writes nothing when no space in the database can be recognised', async () => {
    const run = runOver({ held: [{ ...HELD, name: 'A bed somewhere else' }] });

    const outcome = await publishPlantings(run.steps, GARDEN);

    expect(outcome.kind).toBe('not-written');
    expect(run.sent).toStrictEqual([]);
  });

  it('stops at the first refusal and says how many landed', async () => {
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED),
      refuseAfter: 1,
    });

    expect(await publishPlantings(run.steps, GARDEN)).toStrictEqual({
      kind: 'not-written',
      reason: 'that space holds no such container',
      count: 1,
    });
  });

  it('writes nothing for a plant whose crop has no record behind it', async () => {
    const run = runOver({ identities: withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED) });

    const outcome = await publishPlantings(run.steps, { ...GARDEN, crops: new Map() });

    expect(outcome.kind).toBe('not-written');
    expect(run.sent).toStrictEqual([]);
  });

  it('answers rather than throwing when the read never gets there', async () => {
    const run = runOver({ readThrows: true });

    // This runs after the gardener has left the screen, so an exception here
    // would have nowhere at all to go.
    expect(await publishPlantings(run.steps, GARDEN)).toStrictEqual({
      kind: 'not-written',
      reason: 'the network is not there',
      count: 0,
    });
  });
});
