import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden, NewSpaceContents } from '@trellis/db/garden';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  type ClimateCell,
  type GardenSpace,
  type TimeInvestment,
} from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../day/season';
import { writeGarden, type AddSpaceCall, type CreateGardenCall } from '../onboarding/publish';

import { catchUpGarden, catchUpPlan, outstandingSpaces, type CatchUpSteps } from './catch-up';
import { curatedCrop, gardenSpaceOf } from './garden.test-helper';
import {
  accountNamesIn,
  NO_LEDGER,
  withAccountName,
  withSpaceIdentity,
  type GardenLedger,
} from './identities';
import { heldSpacesFrom } from './link-space';
import { mintOneAtATime } from './minting';

/**
 * The catch-up, and every way one gardener could end up with two gardens.
 *
 * `create_garden` mints a new garden on every call and nothing can ask it to
 * repeat itself, so duplicating a garden is the failure this must not
 * introduce, and it is worse than the bug being fixed. Each case below is one
 * way it could happen, driven through the real `catchUpGarden` rather than
 * through a rule restated here.
 *
 * The account is a list of rows and a counter, and the counter is what the
 * assertions read: what matters is not what came back but how many times
 * anything was minted.
 */

/** A real derived cell, taken off the seeded season rather than invented. */
const CELL: ClimateCell = loadSeason().climate;

/**
 * The week every garden in this file was planned against.
 *
 * The band's own investment rather than three parts written out here, so a
 * garden handed over states exactly the week setting up would have written for
 * it.
 */
const INVESTMENT: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes;

/** The one crop these gardens plant, with its real curated record. */
const RADISH: CropRecord = curatedCrop('radish');
const CROPS: ReadonlyMap<string, CropRecord> = new Map([[RADISH.slug, RADISH]]);

/** One row of the account, in the shape the recognising read hands over. */
interface AccountRow {
  readonly id: string;
  readonly name: string;
  readonly exposure: string;
  readonly placement: string;
  readonly locations: { readonly id: string; readonly climate_cell_key: string | null };
  readonly containers: readonly {
    readonly id: string;
    readonly kind: string;
    readonly label: string;
  }[];
}

/** A stand-in account: what it holds, and how many times anything minted. */
interface Account {
  readonly rows: AccountRow[];
  /**
   * How many places `create_garden` minted, which is what must not run away.
   *
   * One per call, because that is what the function does. It is the count both
   * failures show up in: a garden written twice, and a garden whose every bed
   * brought its own copy of the one place the gardener typed.
   */
  minted: () => number;
  readonly createGarden: CreateGardenCall;
  readonly addSpace: AddSpaceCall;
  readonly readSpaces: CatchUpSteps['readSpaces'];
}

/** One bed with one radish in it, through the real schema. */
function spaceOf(id: string, name: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name,
    containers: [{ id: `${id}-bed`, label: 'one raised bed' }],
    plantings: [{ id: `${id}-radish`, container: `${id}-bed`, crop: RADISH.slug }],
  });
}

/**
 * An account that mints a garden whenever it is asked, the way the function
 * does.
 *
 * @param options.holdRead - Held until settled, to keep a read in the air.
 * @param options.refuseRead - Said when the read is refused instead.
 * @returns The account.
 */
function accountOf(options: { holdRead?: Promise<void>; refuseRead?: string } = {}): Account {
  const rows: AccountRow[] = [];
  /** Each place it holds, under the climate cell the call that minted it named. */
  const places = new Map<string, string | null>();

  /** One space written into a place that exists, which is what both writes end in. */
  const write = (place: string, contents: NewSpaceContents): MintedGarden => {
    const id = `row-${String(rows.length + 1)}`;
    const containers = contents.containers.map((container, at) => ({
      id: `${id}-c${String(at)}`,
      kind: container.kind,
      label: container.label,
      key: container.key,
    }));
    rows.push({
      id,
      name: contents.space.name,
      exposure: contents.space.exposure,
      placement: contents.space.placement,
      locations: { id: place, climate_cell_key: places.get(place) ?? null },
      containers,
    });
    return {
      space: id,
      location: place,
      containers: Object.fromEntries(containers.map((row) => [row.key, row.id])),
    };
  };

  const createGarden: CreateGardenCall = (garden) => {
    const place = `place-${String(places.size + 1)}`;
    places.set(place, garden.climate_cell.cell_key);
    return Promise.resolve({ data: write(place, garden), error: null });
  };
  // The function refuses a place the caller does not own, and a place nothing
  // holds is the same answer; see `0021_add_space.sql`.
  const addSpace: AddSpaceCall = (space) =>
    Promise.resolve(
      places.has(space.location_id)
        ? { data: write(space.location_id, space), error: null }
        : { data: null, error: { message: 'this gardener has no place with that identifier' } },
    );

  return {
    rows,
    minted: () => places.size,
    createGarden,
    addSpace,
    readSpaces: async () => {
      await (options.holdRead ?? Promise.resolve());
      if (options.refuseRead !== undefined)
        return { data: null, error: { message: options.refuseRead } };
      return { data: rows, error: null };
    },
  };
}

/** A handset, with the ledger a reinstall is the emptying of. */
interface Handset {
  readonly steps: CatchUpSteps;
  ledger: () => GardenLedger;
}

/** One phone, with the account behind it. */
function handsetOn(account: Account, start: GardenLedger = NO_LEDGER): Handset {
  let ledger = start;
  return {
    steps: {
      readIdentities: () => Promise.resolve(ledger.spaces),
      readAccountNames: () => Promise.resolve(accountNamesIn(ledger)),
      readSpaces: account.readSpaces,
      createGarden: account.createGarden,
      addSpace: account.addSpace,
      remember: (spaceId: string, minted: MintedGarden) => {
        ledger = withSpaceIdentity(ledger, spaceId, minted);
        return Promise.resolve();
      },
    },
    ledger: () => ledger,
  };
}

/** The garden on the handset, as the catch-up is handed it. */
function gardenOf(
  spaces: readonly GardenSpace[],
  cell: ClimateCell | null = CELL,
): {
  readonly spaces: readonly GardenSpace[];
  readonly cell: ClimateCell | null;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly timeInvestment: TimeInvestment;
} {
  return { spaces, cell, crops: CROPS, timeInvestment: INVESTMENT };
}

describe('a garden that never reached the account', () => {
  it('is minted once, and the ledger then names it', async () => {
    const account = accountOf();
    const handset = handsetOn(account);
    const space = spaceOf('space-offline', 'The bed nothing wrote');

    const outcome = await catchUpGarden(handset.steps, gardenOf([space]));

    expect(outcome).toStrictEqual({ written: [space.id], linked: [], waiting: [] });
    expect(account.minted()).toBe(1);
    expect(handset.ledger().spaces[space.id]?.space).toBe('row-1');
  });

  it('carries every plant the garden holds, not only the ones it started with', async () => {
    const account = accountOf();
    const handset = handsetOn(account);
    const space = gardenSpaceOf({
      id: 'space-grown',
      name: 'The bed that grew',
      containers: [{ id: 'space-grown-bed', label: 'one raised bed' }],
      plantings: [
        { id: 'first', container: 'space-grown-bed', crop: RADISH.slug },
        { id: 'added-later', container: 'space-grown-bed', crop: RADISH.slug },
      ],
    });

    await catchUpGarden(handset.steps, gardenOf([space]));

    expect(account.minted()).toBe(1);
  });

  it('is not minted where this handset kept no measurement of its place', async () => {
    const account = accountOf();
    const handset = handsetOn(account);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const outcome = await catchUpGarden(
      handset.steps,
      gardenOf([spaceOf('space-unmeasured', 'The bed with no measurement')], null),
    );

    expect(outcome).toStrictEqual({ written: [], linked: [], waiting: [] });
    expect(account.minted()).toBe(0);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('is not minted where the account could not be read at all', async () => {
    const account = accountOf({ refuseRead: 'the network went' });
    const handset = handsetOn(account);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const outcome = await catchUpGarden(
      handset.steps,
      gardenOf([spaceOf('space-no-signal', 'The bed on a train')]),
    );

    expect(outcome).toStrictEqual({ written: [], linked: [], waiting: [] });
    expect(account.minted()).toBe(0);
    warn.mockRestore();
  });
});

describe('the four ways one garden could become two', () => {
  it('running twice mints once', async () => {
    const account = accountOf();
    const handset = handsetOn(account);
    const space = spaceOf('space-twice', 'The bed asked for twice');

    const first = await catchUpGarden(handset.steps, gardenOf([space]));
    const second = await catchUpGarden(handset.steps, gardenOf([space]));

    expect(first.written).toStrictEqual([space.id]);
    expect(second).toStrictEqual({ written: [], linked: [], waiting: [] });
    expect(account.minted()).toBe(1);
  });

  it('running while another run is still in flight mints once', async () => {
    // The read of the first run is held open, which is exactly the window a
    // second run would read an account the first has not written to yet.
    let open = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      open = resolve;
    });
    const account = accountOf({ holdRead: held });
    const handset = handsetOn(account);
    const space = spaceOf('space-overlapping', 'The bed asked for twice at once');

    const both = Promise.all([
      catchUpGarden(handset.steps, gardenOf([space])),
      catchUpGarden(handset.steps, gardenOf([space])),
    ]);
    open();
    const [first, second] = await both;

    expect(first.written).toStrictEqual([space.id]);
    expect(second).toStrictEqual({ written: [], linked: [], waiting: [] });
    expect(account.minted()).toBe(1);
  });

  it('running while setting up is still writing mints once', async () => {
    const account = accountOf();
    const handset = handsetOn(account);
    const space = spaceOf('space-still-writing', 'The bed being written now');

    // Setting up's own write, in the shape `use-onboarding.ts` makes it: the
    // turn covers the write and the ledger together.
    const settingUp = mintOneAtATime(async () => {
      const written = await writeGarden(account.createGarden, {
        space,
        cell: CELL,
        crops: CROPS,
        timeInvestment: INVESTMENT,
      });
      if (written.kind === 'written' && written.minted !== null) {
        await handset.steps.remember(space.id, written.minted);
      }
      return written;
    });
    const catchingUp = catchUpGarden(handset.steps, gardenOf([space]));

    expect((await settingUp).kind).toBe('written');
    expect(await catchingUp).toStrictEqual({ written: [], linked: [], waiting: [] });
    expect(account.minted()).toBe(1);
  });

  it('running after the match route already claimed the garden mints nothing', async () => {
    const account = accountOf();
    const space = spaceOf('space-claimed', 'The bed already claimed');
    // What `link-space.ts` writes down when it recognises a garden written
    // before any identities were handed back.
    const claimed = withSpaceIdentity(NO_LEDGER, space.id, {
      space: 'row-written-long-ago',
      containers: { [`${space.id}-bed`]: 'container-written-long-ago' },
    });
    const handset = handsetOn(account, claimed);

    expect(await catchUpGarden(handset.steps, gardenOf([space]))).toStrictEqual({
      written: [],
      linked: [],
      waiting: [],
    });
    expect(account.minted()).toBe(0);
  });

  it('settles each of several gardens on its own', async () => {
    const account = accountOf();
    const alreadyThere = spaceOf('space-in-account', 'The bed the account holds');
    const outstanding = spaceOf('space-outstanding', 'The bed it does not');

    // The first bed reached the account by setting up, and this handset then
    // lost its ledger, which is the garden `link-space.ts` catches up.
    await writeGarden(account.createGarden, {
      space: alreadyThere,
      cell: CELL,
      crops: CROPS,
      timeInvestment: INVESTMENT,
    });
    const handset = handsetOn(account);

    const outcome = await catchUpGarden(handset.steps, gardenOf([alreadyThere, outstanding]));

    expect(outcome).toStrictEqual({
      written: [outstanding.id],
      linked: [alreadyThere.id],
      waiting: [],
    });
    // Two beds and one place. The bed that was recognised named the place its
    // row sits in, so the bed handed over joined it rather than bringing a
    // second copy of the one town the gardener typed.
    expect(account.rows).toHaveLength(2);
    expect(account.minted()).toBe(1);
    expect(handset.ledger().spaces[alreadyThere.id]?.space).toBe('row-1');
    expect(handset.ledger().spaces[outstanding.id]?.space).toBe('row-2');
  });

  it('hands over one place however many beds the handset held', async () => {
    const account = accountOf();
    const handset = handsetOn(account);
    const beds = ['one', 'two', 'three'].map((which) =>
      spaceOf(`space-of-three-${which}`, `Bed ${which} of three`),
    );

    const outcome = await catchUpGarden(handset.steps, gardenOf(beds));

    expect(outcome.written).toStrictEqual(beds.map((bed) => bed.id));
    expect(account.rows).toHaveLength(3);
    // The first bed of the run makes the place and the two after it join it,
    // which is why the place has to be carried through the run: the ledger read
    // that opened it was made before any of them existed.
    expect(account.minted()).toBe(1);
  });
});

describe('what the catch-up refuses to guess at', () => {
  it('writes nothing new for a garden whose write timed out and landed anyway', async () => {
    const account = accountOf();
    const space = spaceOf('space-timed-out', 'The bed whose answer was lost');
    // The rows are there. What never arrived was the answer naming them, so the
    // ledger is empty and the space still looks outstanding.
    await writeGarden(account.createGarden, {
      space,
      cell: CELL,
      crops: CROPS,
      timeInvestment: INVESTMENT,
    });
    const handset = handsetOn(account);

    const outcome = await catchUpGarden(handset.steps, gardenOf([space]));

    expect(outcome).toStrictEqual({ written: [], linked: [space.id], waiting: [] });
    expect(account.minted()).toBe(1);
    expect(handset.ledger().spaces[space.id]?.space).toBe('row-1');
  });

  it('recognises a bed the gardener renamed while the answer naming it was lost', async () => {
    const account = accountOf();
    const space = spaceOf('space-renamed-offline', 'The bed whose name moved');
    await writeGarden(account.createGarden, {
      space,
      cell: CELL,
      crops: CROPS,
      timeInvestment: INVESTMENT,
    });
    // What the naming screen wrote down: the account still calls this bed what
    // it was called when the rows were written, however the gardener now reads
    // it. Recognition is what that record is for.
    const handset = handsetOn(account, withAccountName(NO_LEDGER, space.id, space.name));
    const renamed: GardenSpace = { ...space, name: 'The bed by the shed' };

    const outcome = await catchUpGarden(handset.steps, gardenOf([renamed]));

    expect(outcome).toStrictEqual({ written: [], linked: [space.id], waiting: [] });
    expect(account.minted()).toBe(1);
  });

  it('mints a second garden for that bed where nothing wrote the older name down', async () => {
    // The same garden with the record missing, which is the failure the record
    // exists to prevent: a bed is recognised by its name, its exposure, its
    // placement and its cell, and a rename moves the one of the four the
    // gardener can move. Nothing here is a rule to keep; it is why the write in
    // `publish-edit.ts` drops the record only once a send has landed.
    const account = accountOf();
    const space = spaceOf('space-renamed-unrecorded', 'The bed whose name moved');
    await writeGarden(account.createGarden, {
      space,
      cell: CELL,
      crops: CROPS,
      timeInvestment: INVESTMENT,
    });
    const handset = handsetOn(account);
    const renamed: GardenSpace = { ...space, name: 'The bed by the shed' };

    const outcome = await catchUpGarden(handset.steps, gardenOf([renamed]));

    expect(outcome).toStrictEqual({ written: [space.id], linked: [], waiting: [] });
    expect(account.minted()).toBe(2);
  });

  it('leaves both alone where two spaces on the handset answer to one description', async () => {
    const account = accountOf();
    const handset = handsetOn(account);
    const one = spaceOf('space-alike-one', 'The bed');
    const other = spaceOf('space-alike-other', 'The bed');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const outcome = await catchUpGarden(handset.steps, gardenOf([one, other]));

    expect(outcome.written).toStrictEqual([]);
    expect([...outcome.waiting].sort()).toStrictEqual([one.id, other.id].sort());
    expect(account.minted()).toBe(0);
    warn.mockRestore();
  });

  it('leaves it alone where two rows in the account answer to the one in hand', async () => {
    const account = accountOf();
    const space = spaceOf('space-two-rows', 'The bed');
    // A gardener with two beds alike in all four, from two handsets.
    await writeGarden(account.createGarden, { space, cell: CELL, crops: CROPS });
    await writeGarden(account.createGarden, { space, cell: CELL, crops: CROPS });
    const handset = handsetOn(account);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const outcome = await catchUpGarden(handset.steps, gardenOf([space]));

    expect(outcome).toStrictEqual({ written: [], linked: [], waiting: [space.id] });
    expect(account.minted()).toBe(2);
    warn.mockRestore();
  });
});

describe('the plan a run is worked out from', () => {
  it('counts a space the ledger names as settled', () => {
    const space = spaceOf('space-named', 'A bed');
    const named = withSpaceIdentity(NO_LEDGER, space.id, { space: 'row-1', containers: {} });
    expect(outstandingSpaces([space], named.spaces)).toStrictEqual([]);
    expect(outstandingSpaces([space], NO_LEDGER.spaces)).toStrictEqual([space]);
  });

  it('takes a row another space is already known by out of what may be recognised', () => {
    const linked = spaceOf('space-linked', 'The bed');
    const outstanding = spaceOf('space-outstanding', 'The bed');
    const ledger = withSpaceIdentity(NO_LEDGER, linked.id, { space: 'row-1', containers: {} });
    const held = heldSpacesFrom([
      {
        id: 'row-1',
        name: 'The bed',
        exposure: linked.exposure,
        placement: linked.placement,
        locations: { id: 'place-1', climate_cell_key: CELL.cell_key },
        containers: [],
      },
    ]);

    const plan = catchUpPlan([outstanding], ledger.spaces, held, CELL.cell_key);

    expect(plan.tryable).toStrictEqual([outstanding]);
    // The row is spoken for, so the second bed cannot be recognised as it and
    // is minted a garden of its own instead of stealing the first one's.
    expect(plan.pool).toStrictEqual([]);
    expect(plan.alike).toStrictEqual([]);
    // And the ledger names no place, because it was written before a place
    // travelled. A run that cannot name one writes a garden rather than a bed.
    expect(plan.place).toBeNull();
  });

  it('reads the place off a ledger that names one', () => {
    const space = spaceOf('space-placed', 'A bed');
    const ledger = withSpaceIdentity(NO_LEDGER, space.id, {
      space: 'row-1',
      location: 'place-1',
      containers: {},
    });

    expect(catchUpPlan([], ledger.spaces, [], CELL.cell_key).place).toBe('place-1');
  });
});
