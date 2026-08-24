import type { MintedGarden } from '@trellis/db/garden';
import type { Container, GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenSpaceOf } from './garden.test-helper';
import {
  accountNamesIn,
  NO_LEDGER,
  withSpaceIdentity,
  type GardenIdentities,
  type GardenLedger,
} from './identities';
import type { HeldSpace } from './link-space';
import {
  publishContainer,
  type ContainerWriteSteps,
  type NewContainerInSpace,
} from './publish-container';

/**
 * Writing one more thing to plant in into the database.
 *
 * The same half `publish-planting.test.ts` covers, and for the same reason: the
 * happy path is a database's to prove and this is the other side of it. That
 * the ledger is read before anything is asked, that what the row turned out to
 * be called is written down as it lands, and that nothing here ever throws,
 * because it runs after the gardener has already left the screen.
 */

/** The cell the garden sits in, which is what names it in a read. */
const CELL_KEY = '44.98,-93.26';

/** The bed the new container is joining. */
const SPACE: GardenSpace = gardenSpaceOf({
  id: 'space-1',
  name: 'One raised bed',
  containers: [{ id: 'space-1-bed', kind: 'raised_bed', label: 'one raised bed' }],
});

/** What the database calls the rows that already exist. */
const SPACE_ROW = '0f5f4d4a-0000-4000-8000-000000000001';
const CONTAINER_ROW = '0f5f4d4a-0000-4000-8000-000000000002';
const PLACE_ROW = '0f5f4d4a-0000-4000-8000-000000000003';

/** What the database calls the container this run adds. */
const ADDED_ROW = '0f5f4d4a-0000-4000-8000-000000000004';

const MINTED: MintedGarden = {
  space: SPACE_ROW,
  location: PLACE_ROW,
  containers: { 'space-1-bed': CONTAINER_ROW },
};

/** The same space, as the row a read would answer with. */
const HELD: HeldSpace = {
  id: SPACE_ROW,
  name: SPACE.name,
  exposure: SPACE.exposure,
  placement: SPACE.placement,
  locations: { id: PLACE_ROW, climate_cell_key: CELL_KEY },
  containers: [{ id: CONTAINER_ROW, kind: 'raised_bed', label: 'one raised bed' }],
};

/** The container the gardener just described, as the device holds it. */
const ADDED: Container = {
  id: 'space-1-container-2',
  kind: 'grow_bag',
  label: 'three grow bags',
  quantity: 3,
  depth_cm: 30,
  growing_medium: 'soilless_potting_mix',
};

/** What one run of the write did, so a test can read both halves of it. */
interface Run {
  readonly steps: ContainerWriteSteps;
  /** Every container the database was handed. */
  readonly sent: NewContainerInSpace[];
  /** How many times the gardener's own spaces were asked for. */
  reads: () => number;
  /** What the ledger holds afterwards. */
  learned: () => GardenIdentities;
}

/** What each of the calls should answer with. */
interface Answers {
  readonly identities?: GardenLedger;
  readonly held?: readonly HeldSpace[];
  readonly refuse?: boolean;
  /** What the call answers with, where a case cares. Null is the answer itself. */
  readonly named?: { readonly answer: unknown };
  readonly readThrows?: boolean;
}

/** A phone with those answers below it. */
function runOver(answers: Answers): Run {
  const sent: NewContainerInSpace[] = [];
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
        if (answers.readThrows === true) {
          return Promise.reject(new Error('the network is not there'));
        }
        return Promise.resolve({ data: answers.held ?? [], error: null });
      },
      addContainer: (container) => {
        if (answers.refuse === true) {
          return Promise.resolve({ data: null, error: { message: 'that space is not yours' } });
        }
        sent.push(container);
        const named = answers.named;
        return Promise.resolve({
          data: named === undefined ? ADDED_ROW : named.answer,
          error: null,
        });
      },
      remember: (spaceId, minted) => {
        ledger = withSpaceIdentity(ledger, spaceId, minted);
        return Promise.resolve();
      },
    },
  };
}

describe('publishContainer', () => {
  it('sends the container, and asks for nothing when the ledger already answers', async () => {
    const run = runOver({ identities: withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED) });

    const outcome = await publishContainer(run.steps, SPACE, CELL_KEY, ADDED);

    expect(outcome).toStrictEqual({ kind: 'written', containerId: ADDED_ROW });
    expect(run.sent).toHaveLength(1);
    expect(run.sent[0]?.garden_space_id).toBe(SPACE_ROW);
    expect(run.reads()).toBe(0);
  });

  it('writes down what the row turned out to be called, beside the one it already knew', async () => {
    // It is the identity a plant added to that bed is sent against, and this is
    // the only moment it is ever said.
    const run = runOver({ identities: withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED) });

    await publishContainer(run.steps, SPACE, CELL_KEY, ADDED);

    expect(run.learned()).toStrictEqual({
      [SPACE.id]: {
        ...MINTED,
        containers: { 'space-1-bed': CONTAINER_ROW, [ADDED.id]: ADDED_ROW },
      },
    });
  });

  it('asks the database to name a space it has never been told about, once', async () => {
    const run = runOver({ held: [HELD] });

    const outcome = await publishContainer(run.steps, SPACE, CELL_KEY, ADDED);

    expect(outcome.kind).toBe('written');
    expect(run.reads()).toBe(1);
  });

  it('writes nothing at all where no row answers to the space', async () => {
    const run = runOver({ held: [] });

    const outcome = await publishContainer(run.steps, SPACE, CELL_KEY, ADDED);

    expect(outcome.kind).toBe('not-written');
    expect(run.sent).toStrictEqual([]);
  });

  it('leaves the ledger alone when the database refused the container', async () => {
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED),
      refuse: true,
    });

    const outcome = await publishContainer(run.steps, SPACE, CELL_KEY, ADDED);

    expect(outcome).toStrictEqual({ kind: 'not-written', reason: 'that space is not yours' });
    expect(run.learned()).toStrictEqual({ [SPACE.id]: MINTED });
  });

  it('says so where the answer carried no identity for the row it wrote', async () => {
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED),
      named: { answer: null },
    });

    expect((await publishContainer(run.steps, SPACE, CELL_KEY, ADDED)).kind).toBe('not-written');
    expect(run.learned()).toStrictEqual({ [SPACE.id]: MINTED });
  });

  it('never throws, whatever the network did', async () => {
    // It runs after the gardener has left the screen, so an exception would
    // have nowhere to go.
    const run = runOver({ readThrows: true });

    expect(await publishContainer(run.steps, SPACE, CELL_KEY, ADDED)).toStrictEqual({
      kind: 'not-written',
      reason: 'the network is not there',
    });
  });
});
