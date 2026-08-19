import type { GardenSpace, Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  accountNameFor,
  accountNamesIn,
  belongsTo,
  claimedBy,
  ledgerFrom,
  mintedFor,
  mintedFrom,
  plantingTarget,
  withAccountName,
  withoutAccountName,
  withSpaceIdentity,
  NO_ACCOUNT_NAMES,
  NO_LEDGER,
} from './identities';
import { gardenSpaceOf } from './garden.test-helper';

/**
 * The ledger, which is a record of what the database said rather than a rule.
 *
 * So what is worth stating here is what it refuses. A stored value it cannot
 * read, and an answer that is not a set of identities, both come back as
 * nothing, because the space is then asked for by name instead and the garden is
 * never the thing at risk.
 *
 * The one rule it does hold is whose garden this handset carries, and that one
 * is a decision rather than a record: `belongsTo` is what stops one gardener
 * being shown another's garden, and what stops a garden written before an owner
 * was recorded being thrown away.
 */

/** Two gardeners, as their auth users are identified. */
const GARDENER_A = 'aaaaaaaa-0000-4000-8000-000000000001';
const GARDENER_B = 'bbbbbbbb-0000-4000-8000-000000000002';

/** One garden of one bed, which is what the ledger is keyed against below. */
const SPACE = gardenSpaceOf({
  id: 'space-1',
  name: 'One raised bed',
  containers: [{ id: 'space-1-bed' }],
  plantings: [{ id: 'space-1-radish', container: 'space-1-bed', crop: 'radish' }],
});

/** The one plant that bed holds, which is what a target is asked for. */
const PLANTING = onlyPlanting(SPACE);

/** What `create_garden` answers with, in the shape it answers in. */
const MINTED = {
  space: '0f5f4d4a-0000-4000-8000-000000000001',
  containers: { 'space-1-bed': '0f5f4d4a-0000-4000-8000-000000000002' },
};

/**
 * The one planting of a fixture, refusing a fixture that plants nothing.
 *
 * @param space - The space.
 * @returns Its first planting.
 * @throws {Error} When the fixture has stopped planting anything.
 */
function onlyPlanting(space: GardenSpace): Planting {
  const [first] = space.plantings;
  if (first === undefined) throw new Error('The fixture plants nothing.');
  return first;
}

describe('ledgerFrom', () => {
  it('reads a ledger back', () => {
    const held = { profile: GARDENER_A, spaces: { [SPACE.id]: MINTED } };
    const stored: unknown = JSON.parse(JSON.stringify(held));

    expect(ledgerFrom(stored)).toStrictEqual(held);
  });

  it('discards a stored value it cannot read', () => {
    // A hand-edited store, or a shape this version no longer speaks. Repairing
    // it would be inventing what the database calls a row.
    expect(ledgerFrom({ profile: null, spaces: { 'space-1': 'a-space-row' } })).toStrictEqual(
      NO_LEDGER,
    );
    expect(ledgerFrom('nonsense')).toStrictEqual(NO_LEDGER);
  });
});

describe('belongsTo', () => {
  it('keeps a garden this handset has never named an owner for', () => {
    // A fresh install, and a copy written before the ledger recorded an owner.
    // Throwing away a garden that may exist nowhere else would be worse than
    // the one case claiming it guards against.
    expect(belongsTo(NO_LEDGER, GARDENER_A)).toBe(true);
  });

  it('keeps the garden of the gardener who is signing in', () => {
    expect(belongsTo(claimedBy(NO_LEDGER, GARDENER_A), GARDENER_A)).toBe(true);
  });

  it('refuses a garden another gardener claimed', () => {
    expect(belongsTo(claimedBy(NO_LEDGER, GARDENER_A), GARDENER_B)).toBe(false);
  });
});

describe('claimedBy', () => {
  it('keeps every space the unclaimed ledger already named', () => {
    const held = withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED);

    expect(claimedBy(held, GARDENER_A)).toStrictEqual({
      profile: GARDENER_A,
      spaces: { [SPACE.id]: MINTED },
    });
  });
});

describe('what the account still calls a thing', () => {
  it('is the name on the screen until the two have parted', () => {
    expect(accountNameFor(NO_ACCOUNT_NAMES, SPACE.id, SPACE.name)).toBe(SPACE.name);
  });

  it('is the older name once a rename has not reached the account', () => {
    const held = withAccountName(NO_LEDGER, SPACE.id, SPACE.name);

    expect(accountNameFor(accountNamesIn(held), SPACE.id, 'Back beds')).toBe(SPACE.name);
  });

  it('does not move when the gardener renames the same bed twice', () => {
    // Two renames with no signal in between. The account's own name did not
    // move for the first, so recording the second would leave the bed
    // answering to a word nothing ever held.
    const once = withAccountName(NO_LEDGER, SPACE.id, SPACE.name);
    const twice = withAccountName(once, SPACE.id, 'Back beds');

    expect(accountNameFor(accountNamesIn(twice), SPACE.id, 'The long bed')).toBe(SPACE.name);
  });

  it('goes once the account has caught up', () => {
    const held = withAccountName(NO_LEDGER, SPACE.id, SPACE.name);

    expect(accountNamesIn(withoutAccountName(held, SPACE.id))).toStrictEqual({});
  });

  it('survives a gardener claiming the garden and a store it is read back from', () => {
    // Both are places a field has been dropped before: the claim rebuilt the
    // ledger by naming its parts, and the stored shape is read by a schema that
    // strips what it does not declare.
    const held = withAccountName(withSpaceIdentity(NO_LEDGER, SPACE.id, MINTED), SPACE.id, 'A bed');
    const claimed = claimedBy(held, GARDENER_A);
    const stored: unknown = JSON.parse(JSON.stringify(claimed));

    expect(accountNamesIn(claimed)).toStrictEqual({ [SPACE.id]: 'A bed' });
    expect(ledgerFrom(stored)).toStrictEqual(claimed);
  });
});

describe('mintedFrom', () => {
  it('reads what the function answered with', () => {
    expect(mintedFrom(MINTED)).toStrictEqual(MINTED);
  });

  it('answers nothing for the bare identifier the function used to return', () => {
    // The shape before `0019_garden_identities.sql`. A build talking to an older
    // project gets a garden that is written and identities that are not known,
    // which is the same state it handles for a garden written last week.
    expect(mintedFrom('0f5f4d4a-0000-4000-8000-000000000001')).toBeNull();
    expect(mintedFrom(null)).toBeNull();
  });
});

describe('withSpaceIdentity', () => {
  it('adds one space without disturbing the others', () => {
    const first = withSpaceIdentity(claimedBy(NO_LEDGER, GARDENER_A), 'space-0', MINTED);
    const both = withSpaceIdentity(first, SPACE.id, MINTED);

    expect(Object.keys(both.spaces).sort()).toStrictEqual(['space-0', SPACE.id].sort());
    expect(mintedFor(both.spaces, 'space-0')).toStrictEqual(MINTED);
    // And the owner is untouched, because naming a row says nothing about whose
    // handset it is written on.
    expect(both.profile).toBe(GARDENER_A);
  });
});

describe('plantingTarget', () => {
  it('names the space and the container the plant stands in', () => {
    expect(plantingTarget(MINTED, PLANTING)).toStrictEqual({
      garden_space_id: MINTED.space,
      container_id: MINTED.containers['space-1-bed'],
    });
  });

  it('names nothing for a container the ledger was written before', () => {
    const elsewhere: Planting = { ...PLANTING, container_id: 'space-1-second-bed' };

    // Sending the space with a made-up container would be refused by the
    // function anyway, and would deserve to be: the two columns a planting
    // carries have to agree.
    expect(plantingTarget(MINTED, elsewhere)).toBeNull();
  });
});
