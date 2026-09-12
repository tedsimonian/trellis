import { instantFor, type MintedGarden } from '@trellis/db/garden';
import type { GardenSpace, ShadeLevel } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GardenEdit } from './edits';
import { gardenSpaceOf } from './garden.test-helper';
import {
  accountNamesIn,
  withAccountName,
  withoutAccountName,
  withSpaceIdentity,
  NO_LEDGER,
  type GardenLedger,
} from './identities';
import type { HeldSpace } from './link-space';
import { publishEdits, type EditWriteSteps } from './publish-edit';

/**
 * The write that carries a changed answer to the account, with the calls stood
 * in for.
 *
 * `comes-back-after-a-reinstall.test.ts` drives the happy path against a real
 * PostgreSQL. This is the other side: that each answer goes to the call that
 * can carry it, that the bed is named once however many answers are about it,
 * that an answer nothing can address is left behind without stopping the rest,
 * that a refusal stops the run, and that nothing here ever throws. The last is
 * load-bearing, because this runs after the gardener has already left the
 * control they pressed and an exception would have nowhere to go.
 */

/** The cell the garden sits in, which is what names it in a read. */
const CELL_KEY = '44.98,-93.26';

/** One bed with two groups in it. */
const SPACE: GardenSpace = gardenSpaceOf({
  id: 'space-1',
  name: 'One raised bed',
  purpose: 'food',
  containers: [{ id: 'space-1-bed', kind: 'raised_bed', label: 'one raised bed' }],
  plantings: [
    { id: 'space-1-radish', container: 'space-1-bed', crop: 'radish' },
    { id: 'space-1-radish-2', container: 'space-1-bed', crop: 'radish' },
  ],
});

/** What the database calls that bed, its container and both plants. */
const MINTED: MintedGarden = {
  space: '0f5f4d4a-0000-4000-8000-000000000001',
  location: '0f5f4d4a-0000-4000-8000-000000000003',
  containers: { 'space-1-bed': '0f5f4d4a-0000-4000-8000-000000000002' },
  plantings: {
    'space-1-radish': '0f5f4d4a-0000-4000-8000-000000000011',
    'space-1-radish-2': '0f5f4d4a-0000-4000-8000-000000000012',
  },
};

/** The same bed, as the row a read would answer with. */
const HELD: HeldSpace = {
  id: MINTED.space,
  name: SPACE.name,
  exposure: SPACE.exposure,
  placement: SPACE.placement,
  locations: { id: MINTED.location ?? '', climate_cell_key: CELL_KEY },
  containers: [
    { id: '0f5f4d4a-0000-4000-8000-000000000002', kind: 'raised_bed', label: 'one raised bed' },
  ],
};

/** What the gardener changed about that bed. */
const NAME: GardenEdit = { kind: 'name', spaceId: SPACE.id, name: 'Back beds' };
const LABEL: GardenEdit = {
  kind: 'label',
  spaceId: SPACE.id,
  containerId: 'space-1-bed',
  label: 'Bed one',
};
/**
 * The answer about the bed itself that most of the tests below send beside a
 * plant's own, so a bed-level answer landing and a plant-level one being left
 * behind can be told apart in one run.
 *
 * It was what the bed is for until the captain's playtest of 11 September 2026
 * took that question off the product, and how much sun the bed gets is what
 * carries the claim now: an answer about the bed, written from its own settings
 * screen, through a call of its own.
 */
const SUN: GardenEdit = { kind: 'sun', spaceId: SPACE.id, hours: 4, shade: 'partial' };
const FIRST_COUNT: GardenEdit = {
  kind: 'count',
  spaceId: SPACE.id,
  plantingId: 'space-1-radish',
  count: 4,
};
const SECOND_COUNT: GardenEdit = {
  kind: 'count',
  spaceId: SPACE.id,
  plantingId: 'space-1-radish-2',
  count: 3,
};
const SOWN: Extract<GardenEdit, { kind: 'sown' }> = {
  kind: 'sown',
  spaceId: SPACE.id,
  plantingId: 'space-1-radish',
  on: '2027-04-20',
};

/** The instant the account holds that day as, which is what the call carries. */
const SOWN_AT = instantFor(SOWN.on);

const COVER: Extract<GardenEdit, { kind: 'cover' }> = {
  kind: 'cover',
  spaceId: SPACE.id,
  plantingId: 'space-1-radish',
  raisedUnderCover: true,
};

const JOB_DONE: Extract<GardenEdit, { kind: 'jobDone' }> = {
  kind: 'jobDone',
  spaceId: SPACE.id,
  plantingId: 'space-1-radish',
  templateId: 'support.stake',
  on: '2027-05-11',
};

const WATERED: Extract<GardenEdit, { kind: 'watered' }> = {
  kind: 'watered',
  spaceId: SPACE.id,
  plantingId: 'space-1-radish',
  on: '2027-05-12',
};

const HARDENED: Extract<GardenEdit, { kind: 'hardened' }> = {
  kind: 'hardened',
  spaceId: SPACE.id,
  plantingId: 'space-1-radish',
  days: 4,
  on: '2027-05-12',
};

const SHADED: Extract<GardenEdit, { kind: 'shaded' }> = {
  kind: 'shaded',
  spaceId: SPACE.id,
  plantingId: 'space-1-radish',
  until: '2027-07-19',
};

/** What one run of the write did, so a test can read every part of it. */
interface Run {
  readonly steps: EditWriteSteps;
  /** Every bed the account was told what it is called, in the order it was told. */
  readonly names: [string, string][];
  /** Every container the account was told what it is called, in that order. */
  readonly labels: [string, string][];
  /** Every container the account was told whether it is already filled, in that order. */
  readonly fills: [string, boolean][];
  /** Every thing whose older name the ledger has been told to drop. */
  readonly forgotten: string[];
  /** Every bed the account was told how much sun it gets, in that order. */
  readonly suns: [string, number | null, ShadeLevel][];
  /** Every group the account was told about, in the order it was told. */
  readonly counts: [string, number][];
  /** Every move, as the plant and the container it went into. */
  readonly moves: [string, string][];
  /** Every plant the account was told is in the ground, in the order it was told. */
  readonly sowings: [string, string][];
  /** Every plant the account was told where it was raised, in the order it was told. */
  readonly covers: [string, boolean][];
  /** Every plant the account was told how far it has got, in the order it was told. */
  readonly stages: [string, string, string][];
  /** Every answer the account was told about what the gardener already has. */
  readonly marks: [string, string, string][];
  /** Every job the account was told is finished for good, in the order it was told. */
  readonly jobsDone: [string, string, string][];
  /** Every plant the account was told the day it last got water, in that order. */
  readonly waterings: [string, string][];
  /** Every run the account was told how far it has come, in that order. */
  readonly hardenings: [string, number, string][];
  readonly shadings: [string, string][];
  /** Every plant the account was told how many trips out found nothing, in that order. */
  readonly emptyHanded: [string, number][];
  /** Every plant the account was told still has more to come, in that order. */
  readonly stillPicking: [string, string][];
  /** Every plant the account was told is over, in the order it was told. */
  readonly endings: [string, string, string][];
  /** How many times the gardener's own spaces were asked for. */
  reads: () => number;
}

/** What one of the calls should answer with. */
interface Answers {
  readonly identities?: GardenLedger;
  readonly held?: readonly HeldSpace[];
  /** Said by every call after this many have already been made. */
  readonly refuseAfter?: number;
  readonly readThrows?: boolean;
}

/** Said when a call is made to refuse. */
const REFUSAL = 'the network is not there';

/** A phone with the calls below it. */
function runOver(answers: Answers): Run {
  const names: [string, string][] = [];
  const labels: [string, string][] = [];
  const fills: [string, boolean][] = [];
  const forgotten: string[] = [];
  const suns: [string, number | null, ShadeLevel][] = [];
  const counts: [string, number][] = [];
  const moves: [string, string][] = [];
  const sowings: [string, string][] = [];
  const covers: [string, boolean][] = [];
  const stages: [string, string, string][] = [];
  const marks: [string, string, string][] = [];
  const jobsDone: [string, string, string][] = [];
  const waterings: [string, string][] = [];
  const hardenings: [string, number, string][] = [];
  const shadings: [string, string][] = [];
  const emptyHanded: [string, number][] = [];
  const stillPicking: [string, string][] = [];
  const endings: [string, string, string][] = [];
  let ledger = answers.identities ?? NO_LEDGER;
  let reads = 0;
  const made = (): number =>
    names.length +
    labels.length +
    suns.length +
    fills.length +
    counts.length +
    sowings.length +
    covers.length +
    stages.length +
    marks.length +
    jobsDone.length +
    waterings.length +
    hardenings.length;
  const refuse = (): boolean => made() === answers.refuseAfter;
  return {
    names,
    labels,
    fills,
    forgotten,
    suns,
    counts,
    moves,
    sowings,
    covers,
    stages,
    marks,
    jobsDone,
    waterings,
    hardenings,
    shadings,
    emptyHanded,
    stillPicking,
    endings,
    reads: () => reads,
    steps: {
      readIdentities: () => Promise.resolve(ledger.spaces),
      readAccountNames: () => Promise.resolve(accountNamesIn(ledger)),
      forgetAccountName: (id) => {
        forgotten.push(id);
        ledger = withoutAccountName(ledger, id);
        return Promise.resolve();
      },
      setThermometer: () => Promise.resolve({ error: null }),
      setVents: () => Promise.resolve({ error: null }),
      setContainerSize: () => Promise.resolve({ error: null }),
      setContainerCount: () => Promise.resolve({ error: null }),
      setContainerResting: () => Promise.resolve({ error: null }),
      setResting: () => Promise.resolve({ error: null }),
      recordRestWhileAway: () => Promise.resolve({ error: null }),
      recordRestOffer: () => Promise.resolve({ error: null }),
      setStillTending: () => Promise.resolve({ error: null }),
      setName: (spaceId, name) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        names.push([spaceId, name]);
        return Promise.resolve({ error: null });
      },
      setLabel: (containerId, label) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        labels.push([containerId, label]);
        return Promise.resolve({ error: null });
      },
      setFilled: (containerId, filled) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        fills.push([containerId, filled]);
        return Promise.resolve({ error: null });
      },
      readSpaces: () => {
        reads += 1;
        if (answers.readThrows === true) return Promise.reject(new Error(REFUSAL));
        return Promise.resolve({ data: answers.held ?? [], error: null });
      },
      remember: (spaceId, minted) => {
        ledger = withSpaceIdentity(ledger, spaceId, minted);
        return Promise.resolve();
      },
      setSun: (spaceId, hours, shade) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        suns.push([spaceId, hours, shade]);
        return Promise.resolve({ error: null });
      },
      setCount: (plantingId, count) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        counts.push([plantingId, count]);
        return Promise.resolve({ error: null });
      },
      setContainer: (plantingId, containerId) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        moves.push([plantingId, containerId]);
        return Promise.resolve({ error: null });
      },
      setSown: (plantingId, startedAt) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        sowings.push([plantingId, startedAt]);
        return Promise.resolve({ error: null });
      },
      setCover: (plantingId, raisedUnderCover) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        covers.push([plantingId, raisedUnderCover]);
        return Promise.resolve({ error: null });
      },
      setStage: (plantingId, stageKey, enteredAt) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        stages.push([plantingId, stageKey, enteredAt]);
        return Promise.resolve({ error: null });
      },
      setMark: (plantingId, supply, mark) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        marks.push([plantingId, supply, mark]);
        return Promise.resolve({ error: null });
      },
      setJobDone: (plantingId, templateId, doneOn) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        jobsDone.push([plantingId, templateId, doneOn]);
        return Promise.resolve({ error: null });
      },
      setWatered: (plantingId, on) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        waterings.push([plantingId, on]);
        return Promise.resolve({ error: null });
      },
      setHardened: (plantingId, days, on) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        hardenings.push([plantingId, days, on]);
        return Promise.resolve({ error: null });
      },
      setShaded: (plantingId, until) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        shadings.push([plantingId, until]);
        return Promise.resolve({ error: null });
      },
      setEmptyHanded: (plantingId, run) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        emptyHanded.push([plantingId, run]);
        return Promise.resolve({ error: null });
      },
      setStillPicking: (plantingId, on) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        stillPicking.push([plantingId, on]);
        return Promise.resolve({ error: null });
      },
      setEnded: (plantingId, status, endedAt) => {
        if (refuse()) return Promise.resolve({ error: { message: REFUSAL } });
        endings.push([plantingId, status, endedAt]);
        return Promise.resolve({ error: null });
      },
    },
  };
}

/** The request, over whichever answers moved. */
function request(edits: readonly GardenEdit[]): Parameters<typeof publishEdits>[1] {
  return { spaces: [SPACE], cellKey: CELL_KEY, edits };
}

/** A ledger naming the bed and everything in it, which is the ordinary case. */
const LEDGER = withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED);

describe('publishEdits', () => {
  it('sends each answer to the call that can carry it, by the identities the account gave', async () => {
    const run = runOver({ identities: LEDGER });

    const sent = await publishEdits(run.steps, request([SUN, FIRST_COUNT, SECOND_COUNT]));

    expect(sent).toStrictEqual([SUN, FIRST_COUNT, SECOND_COUNT]);
    expect(run.suns).toStrictEqual([[MINTED.space, 4, 'partial']]);
    expect(run.counts).toStrictEqual([
      ['0f5f4d4a-0000-4000-8000-000000000011', 4],
      ['0f5f4d4a-0000-4000-8000-000000000012', 3],
    ]);
    // The ledger answers, so nothing is asked and nothing is worked out.
    expect(run.reads()).toBe(0);
  });

  it('tells the account a bed is unwatched rather than sending the hours it used to hold', async () => {
    // "I have not watched it" is an answer and `set_space_sun` clears the column
    // on a null figure, so that is what has to arrive. Sending the hours the bed
    // used to carry would leave the account holding an observation the gardener
    // has just taken back.
    const run = runOver({ identities: LEDGER });
    const unwatched: GardenEdit = {
      kind: 'sun',
      spaceId: SPACE.id,
      hours: undefined,
      shade: 'none',
    };

    const sent = await publishEdits(run.steps, request([unwatched]));

    expect(sent).toStrictEqual([unwatched]);
    expect(run.suns).toStrictEqual([[MINTED.space, null, 'none']]);
  });

  it('asks the account to name the bed once, however many answers are about it', async () => {
    const run = runOver({ held: [HELD] });

    await publishEdits(run.steps, request([SUN, FIRST_COUNT, SECOND_COUNT]));

    expect(run.reads()).toBe(1);
  });

  it('leaves a count behind where nothing can name the plant, and sends the rest', async () => {
    // Every garden whose ledger was written before the plantings travelled. The
    // bed is named and the plants are not, so the bed's own answer still lands.
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, { ...MINTED, plantings: undefined }),
    });

    const sent = await publishEdits(run.steps, request([FIRST_COUNT, SUN]));

    expect(sent).toStrictEqual([SUN]);
    expect(run.counts).toStrictEqual([]);
  });

  it('sends nothing at all where nothing can name the bed', async () => {
    const run = runOver({ held: [{ ...HELD, name: 'A bed somewhere else' }] });

    expect(await publishEdits(run.steps, request([SUN, FIRST_COUNT]))).toStrictEqual([]);
    expect(run.suns).toStrictEqual([]);
    expect(run.counts).toStrictEqual([]);
  });

  it('stops at the first refusal and answers with what landed', async () => {
    const run = runOver({ identities: LEDGER, refuseAfter: 1 });

    const sent = await publishEdits(run.steps, request([SUN, FIRST_COUNT, SECOND_COUNT]));

    // The network is the ordinary reason a call is refused, and the two after it
    // would learn the same thing at the cost of a request each.
    expect(sent).toStrictEqual([SUN]);
    expect(run.counts).toStrictEqual([]);
  });

  it('answers rather than throwing when the read never gets there', async () => {
    const run = runOver({ readThrows: true });

    expect(await publishEdits(run.steps, request([SUN]))).toStrictEqual([]);
  });

  it('tells the account what the gardener now calls the bed', async () => {
    const run = runOver({ identities: LEDGER });

    const sent = await publishEdits(run.steps, request([NAME]));

    expect(sent).toStrictEqual([NAME]);
    expect(run.names).toStrictEqual([[MINTED.space, 'Back beds']]);
  });

  it('tells the account what the gardener now calls the thing in the bed', async () => {
    const run = runOver({ identities: LEDGER });

    const sent = await publishEdits(run.steps, request([LABEL]));

    expect(sent).toStrictEqual([LABEL]);
    expect(run.labels).toStrictEqual([['0f5f4d4a-0000-4000-8000-000000000002', 'Bed one']]);
  });

  it('recognises a bed the account still knows by the name it was given at first', async () => {
    // The gardener renamed the bed while the phone had no signal, so the account
    // holds `One raised bed` and the device draws `Back beds`. Recognition reads
    // the first, or this garden would be written to the account a second time.
    const renamed: GardenSpace = { ...SPACE, name: 'Back beds' };
    const run = runOver({
      identities: withAccountName(NO_LEDGER, SPACE.id, SPACE.name),
      held: [HELD],
    });

    const sent = await publishEdits(run.steps, {
      spaces: [renamed],
      cellKey: CELL_KEY,
      edits: [NAME],
    });

    expect(sent).toStrictEqual([NAME]);
    expect(run.names).toStrictEqual([[MINTED.space, 'Back beds']]);
  });

  it('drops the older name once the account has caught up, and not before', async () => {
    const landed = runOver({ identities: LEDGER });
    const refused = runOver({ identities: LEDGER, refuseAfter: 0 });

    await publishEdits(landed.steps, request([NAME, LABEL]));
    await publishEdits(refused.steps, request([NAME]));

    // Both things the gardener renamed, and each one only once it arrived. A
    // record dropped on a request that never landed would leave the bed
    // unrecognisable, which is what the record is for.
    expect(landed.forgotten).toStrictEqual([SPACE.id, 'space-1-bed']);
    expect(refused.forgotten).toStrictEqual([]);
  });

  it('leaves a name behind where nothing can name the container, and sends the rest', async () => {
    // Every garden whose ledger was written before the containers travelled.
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, { ...MINTED, containers: {} }),
    });

    const sent = await publishEdits(run.steps, request([LABEL, SUN]));

    expect(sent).toStrictEqual([SUN]);
    expect(run.labels).toStrictEqual([]);
    expect(run.forgotten).toStrictEqual([]);
  });

  it('stops at a refused name, so the answers behind it stay owed', async () => {
    const run = runOver({ identities: LEDGER, refuseAfter: 0 });

    expect(await publishEdits(run.steps, request([NAME, SUN]))).toStrictEqual([]);
    expect(run.suns).toStrictEqual([]);
  });

  it('tells the account a seed is in the ground, as the instant the column holds', async () => {
    const run = runOver({ identities: LEDGER });

    const sent = await publishEdits(run.steps, request([SOWN]));

    expect(sent).toStrictEqual([SOWN]);
    expect(run.sowings).toStrictEqual([['0f5f4d4a-0000-4000-8000-000000000011', SOWN_AT]]);
  });

  it('leaves a seed behind where nothing can name the plant, and sends the rest', async () => {
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, { ...MINTED, plantings: undefined }),
    });

    const sent = await publishEdits(run.steps, request([SOWN, SUN]));

    expect(sent).toStrictEqual([SUN]);
    expect(run.sowings).toStrictEqual([]);
  });

  it('stops at a refused seed, so the count behind it stays owed', async () => {
    const run = runOver({ identities: LEDGER, refuseAfter: 0 });

    expect(await publishEdits(run.steps, request([SOWN, FIRST_COUNT]))).toStrictEqual([]);
    expect(run.counts).toStrictEqual([]);
  });

  it('tells the account a tray was raised under cover', async () => {
    const run = runOver({ identities: LEDGER });

    const sent = await publishEdits(run.steps, request([COVER]));

    expect(sent).toStrictEqual([COVER]);
    expect(run.covers).toStrictEqual([['0f5f4d4a-0000-4000-8000-000000000011', true]]);
  });

  it('leaves where a plant was raised behind where nothing can name it, and sends the rest', async () => {
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, { ...MINTED, plantings: undefined }),
    });

    const sent = await publishEdits(run.steps, request([COVER, SUN]));

    expect(sent).toStrictEqual([SUN]);
    expect(run.covers).toStrictEqual([]);
  });

  it('stops at a refused answer about cover, so the count behind it stays owed', async () => {
    const run = runOver({ identities: LEDGER, refuseAfter: 0 });

    expect(await publishEdits(run.steps, request([COVER, FIRST_COUNT]))).toStrictEqual([]);
    expect(run.counts).toStrictEqual([]);
  });

  it('tells the account a one-time job is finished, as the day the work happened', async () => {
    // The day itself and not an instant, which is the one thing that tells this
    // call apart from the three around it: `planting_jobs_done.done_on` is a
    // `date`, so the gardener's own answer travels as the day they gave.
    const run = runOver({ identities: LEDGER });

    const sent = await publishEdits(run.steps, request([JOB_DONE]));

    expect(sent).toStrictEqual([JOB_DONE]);
    expect(run.jobsDone).toStrictEqual([
      ['0f5f4d4a-0000-4000-8000-000000000011', 'support.stake', '2027-05-11'],
    ]);
  });

  it('leaves a finished job behind where nothing can name the plant, and sends the rest', async () => {
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, { ...MINTED, plantings: undefined }),
    });

    const sent = await publishEdits(run.steps, request([JOB_DONE, SUN]));

    expect(sent).toStrictEqual([SUN]);
    expect(run.jobsDone).toStrictEqual([]);
  });

  it('stops at a refused finished job, so the count behind it stays owed', async () => {
    const run = runOver({ identities: LEDGER, refuseAfter: 0 });

    expect(await publishEdits(run.steps, request([JOB_DONE, FIRST_COUNT]))).toStrictEqual([]);
    expect(run.counts).toStrictEqual([]);
  });

  it('tells the account the day a plant last got water', async () => {
    // A `date` column too, for the reason the finished job above is one: the
    // day the gardener says they watered travels as the day they gave.
    const run = runOver({ identities: LEDGER });

    const sent = await publishEdits(run.steps, request([WATERED]));

    expect(sent).toStrictEqual([WATERED]);
    expect(run.waterings).toStrictEqual([['0f5f4d4a-0000-4000-8000-000000000011', '2027-05-12']]);
  });

  it('tells the account how far a hardening-off run has come, as the count and the day', async () => {
    // The count that stands and never a day to add on, which is the one thing
    // that tells this call apart from every other on this road: a send that did
    // not land leaves the account behind by nothing once the next one does.
    const run = runOver({ identities: LEDGER });

    const sent = await publishEdits(run.steps, request([HARDENED]));

    expect(sent).toStrictEqual([HARDENED]);
    expect(run.hardenings).toStrictEqual([
      ['0f5f4d4a-0000-4000-8000-000000000011', 4, '2027-05-12'],
    ]);
  });

  it('leaves both behind where nothing can name the plant, and sends the rest', async () => {
    const run = runOver({
      identities: withSpaceIdentity(NO_LEDGER, SPACE.id, { ...MINTED, plantings: undefined }),
    });

    const sent = await publishEdits(run.steps, request([WATERED, HARDENED, SUN]));

    expect(sent).toStrictEqual([SUN]);
    expect(run.waterings).toStrictEqual([]);
    expect(run.hardenings).toStrictEqual([]);
  });

  it('stops at a refused watering, so the count behind it stays owed', async () => {
    const run = runOver({ identities: LEDGER, refuseAfter: 0 });

    expect(await publishEdits(run.steps, request([WATERED, FIRST_COUNT]))).toStrictEqual([]);
    expect(run.counts).toStrictEqual([]);
  });

  it('tells the account how long the shade over a bed is standing', async () => {
    // The one day sent from here that is in the future. Every other call on this
    // road states a day something happened; this states the day the cloth comes
    // off, which is what `ruleHeatProtect` needs to stay silent until then.
    const run = runOver({ identities: LEDGER });

    const sent = await publishEdits(run.steps, request([SHADED]));

    expect(sent).toStrictEqual([SHADED]);
    expect(run.shadings).toStrictEqual([['0f5f4d4a-0000-4000-8000-000000000011', '2027-07-19']]);
  });

  it('stops at a refused shading, so the count behind it stays owed', async () => {
    const run = runOver({ identities: LEDGER, refuseAfter: 0 });

    expect(await publishEdits(run.steps, request([SHADED, FIRST_COUNT]))).toStrictEqual([]);
    expect(run.counts).toStrictEqual([]);
  });
});
