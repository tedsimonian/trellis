import type { GardenSpace, SpacePurpose } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { answersIn, editsOwed, knownAfter, NOTHING_PUBLISHED } from './edits';
import { gardenSpaceOf } from './garden.test-helper';

/**
 * What the account has not heard yet, which is the whole of what this module
 * decides.
 *
 * The two answers a gardener changes are stored on the device the moment they
 * are pressed, so the question is never "what did they press" but "what has the
 * account not been told". The cases below are the three ways those two answers
 * can differ: a value that moved, a value that appeared, and a value that could
 * not be sent.
 */

/**
 * One bed holding two groups of one plant each.
 *
 * Null is a bed described before the question existed, which the schema states
 * as an absent field rather than as a value claiming nothing.
 */
function bedOf(id: string, purpose: SpacePurpose | null): GardenSpace {
  return gardenSpaceOf({
    id,
    name: `The ${id}`,
    ...(purpose === null ? {} : { purpose }),
    containers: [{ id: `${id}-bed`, label: 'one raised bed' }],
    plantings: [
      { id: `${id}-radish`, container: `${id}-bed`, crop: 'radish' },
      { id: `${id}-radish-2`, container: `${id}-bed`, crop: 'radish' },
    ],
  });
}

/** The same bed with one answer moved. */
function moved(space: GardenSpace, patch: Partial<GardenSpace>): GardenSpace {
  return { ...space, ...patch };
}

/** The same bed with one group counted again. */
function counted(space: GardenSpace, plantingId: string, count: number): GardenSpace {
  return moved(space, {
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId ? { ...planting, quantity: count } : planting,
    ),
  });
}

const BED = bedOf('space-1', 'food');

describe('answersIn', () => {
  it('states what every space and every group says now', () => {
    expect(answersIn([BED])).toStrictEqual({
      purposes: { 'space-1': 'food' },
      counts: { 'space-1-radish': 1, 'space-1-radish-2': 1 },
    });
  });

  it('says nothing about a bed that names no purpose', () => {
    // A space described before the question existed was never asked, so there
    // is no answer to state and none to send.
    expect(answersIn([bedOf('space-1', null)]).purposes).toStrictEqual({});
  });
});

describe('editsOwed', () => {
  it('owes nothing about a garden it has never seen', () => {
    // A bed and a plant that have just appeared were written whole by the flow
    // that added them, so restating their answers would be a second write of
    // something the account already holds.
    expect(editsOwed([BED], NOTHING_PUBLISHED)).toStrictEqual([]);
  });

  it('owes nothing while every answer is the one the account holds', () => {
    expect(editsOwed([BED], answersIn([BED]))).toStrictEqual([]);
  });

  it('names what a bed is now for', () => {
    const changed = moved(BED, { purpose: 'flowers' });

    expect(editsOwed([changed], answersIn([BED]))).toStrictEqual([
      { kind: 'purpose', spaceId: 'space-1', purpose: 'flowers' },
    ]);
  });

  it('names how many plants a group now holds, and the bed it stands in', () => {
    const changed = counted(BED, 'space-1-radish-2', 5);

    expect(editsOwed([changed], answersIn([BED]))).toStrictEqual([
      { kind: 'count', spaceId: 'space-1', plantingId: 'space-1-radish-2', count: 5 },
    ]);
  });

  it('names both when both moved, in the order the garden is read in', () => {
    const changed = counted(moved(BED, { purpose: 'flowers' }), 'space-1-radish', 3);

    expect(editsOwed([changed], answersIn([BED]))).toStrictEqual([
      { kind: 'purpose', spaceId: 'space-1', purpose: 'flowers' },
      { kind: 'count', spaceId: 'space-1', plantingId: 'space-1-radish', count: 3 },
    ]);
  });
});

describe('knownAfter', () => {
  it('takes the answers of a garden it has never seen without sending them', () => {
    const known = knownAfter([BED], NOTHING_PUBLISHED, []);

    expect(known).toStrictEqual(answersIn([BED]));
    expect(editsOwed([BED], known)).toStrictEqual([]);
  });

  it('leaves an answer that could not be sent still owed', () => {
    const changed = moved(BED, { purpose: 'flowers' });
    const known = knownAfter([changed], answersIn([BED]), []);

    // Nothing landed, so the account is still known to hold the old answer and
    // the next change to any answer carries this one too.
    expect(editsOwed([changed], known)).toStrictEqual([
      { kind: 'purpose', spaceId: 'space-1', purpose: 'flowers' },
    ]);
  });

  it('marks an answer that landed and leaves the one beside it owed', () => {
    const changed = counted(moved(BED, { purpose: 'flowers' }), 'space-1-radish', 3);
    const owed = editsOwed([changed], answersIn([BED]));
    const [purpose] = owed;
    if (purpose === undefined) throw new Error('Nothing was owed.');

    const known = knownAfter([changed], answersIn([BED]), [purpose]);

    expect(editsOwed([changed], known)).toStrictEqual([
      { kind: 'count', spaceId: 'space-1', plantingId: 'space-1-radish', count: 3 },
    ]);
  });

  it('takes a bed that has just been described without sending anything about it', () => {
    const second = bedOf('space-2', 'food');
    const known = knownAfter([BED, second], answersIn([BED]), []);

    expect(editsOwed([BED, second], known)).toStrictEqual([]);
  });
});
