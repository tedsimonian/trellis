import type { GardenSpace, Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  identitiesFrom,
  mintedFor,
  mintedFrom,
  plantingTarget,
  withSpaceIdentity,
  NO_IDENTITIES,
} from './identities';
import { gardenSpaceOf } from './garden.test-helper';

/**
 * The ledger, which is a record of what the database said rather than a rule.
 *
 * So what is worth stating here is what it refuses. A stored value it cannot
 * read, and an answer that is not a set of identities, both come back as
 * nothing, because the space is then asked for by name instead and the garden is
 * never the thing at risk.
 */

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

describe('identitiesFrom', () => {
  it('reads a ledger back', () => {
    const stored: unknown = JSON.parse(JSON.stringify({ [SPACE.id]: MINTED }));

    expect(identitiesFrom(stored)).toStrictEqual({ [SPACE.id]: MINTED });
  });

  it('discards a stored value it cannot read', () => {
    // A hand-edited store, or a shape this version no longer speaks. Repairing
    // it would be inventing what the database calls a row.
    expect(identitiesFrom({ 'space-1': 'a-space-row' })).toStrictEqual(NO_IDENTITIES);
    expect(identitiesFrom('nonsense')).toStrictEqual(NO_IDENTITIES);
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
    const first = withSpaceIdentity(NO_IDENTITIES, 'space-0', MINTED);
    const both = withSpaceIdentity(first, SPACE.id, MINTED);

    expect(Object.keys(both).sort()).toStrictEqual(['space-0', SPACE.id].sort());
    expect(mintedFor(both, 'space-0')).toStrictEqual(MINTED);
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
