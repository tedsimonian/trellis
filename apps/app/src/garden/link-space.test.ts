import type { GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenSpaceOf } from './garden.test-helper';
import { NO_ACCOUNT_NAMES } from './identities';
import { heldSpacesFrom, linkSpace, type HeldSpace } from './link-space';

/**
 * Catching up a garden written before any identities were handed back.
 *
 * Two claims are worth stating and the second is the important one. That a row
 * carrying everything the phone put in it is that space written down. And that
 * where two rows answer to the same description, neither is taken: a plant put
 * in the wrong bed is worse than a plant that stayed on the phone, and the phone
 * is where it was anyway.
 */

/** The cell the gardens below all sit in, which the space's own season names. */
const CELL_KEY = '44.98,-93.26';

/** What the database calls the place every row below sits in. */
const PLACE_ROW = 'row-place';

/** One garden of one bed, as the device's own copy holds it. */
function deviceSpace(id: string, name: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name,
    containers: [{ id: `${id}-bed`, kind: 'raised_bed', label: 'one raised bed' }],
  });
}

/** The same space, as a row the database answered with. */
function heldSpace(id: string, name: string, containers: HeldSpace['containers']): HeldSpace {
  return {
    id,
    name,
    exposure: 'outdoor',
    placement: 'backyard',
    locations: { id: PLACE_ROW, climate_cell_key: CELL_KEY },
    containers,
  };
}

/** The one container that bed holds, as a row. */
const BED = { id: 'row-bed', kind: 'raised_bed', label: 'one raised bed' };

const SPACE = deviceSpace('space-1', 'One raised bed');

describe('linkSpace', () => {
  it('names the row the phone itself wrote', () => {
    const held = [heldSpace('row-space', SPACE.name, [BED])];

    expect(linkSpace(SPACE, CELL_KEY, held, NO_ACCOUNT_NAMES)).toStrictEqual({
      space: 'row-space',
      // The place the row sits in, which is what a bed described later joins.
      location: PLACE_ROW,
      containers: { 'space-1-bed': 'row-bed' },
    });
  });

  it('names the row by what the account still calls the space, not by what the gardener does', () => {
    // A rename that has not reached the account yet. The name is one of the
    // four things a space is recognised by, so reading the word on the screen
    // would leave this bed answering to nothing at all.
    const renamed: GardenSpace = { ...SPACE, name: 'Back beds' };
    const held = [heldSpace('row-space', SPACE.name, [BED])];

    expect(linkSpace(renamed, CELL_KEY, held, { [SPACE.id]: SPACE.name })).toStrictEqual({
      space: 'row-space',
      location: PLACE_ROW,
      containers: { 'space-1-bed': 'row-bed' },
    });
  });

  it('names a container by what the account still calls it, for the same reason', () => {
    const [bed] = SPACE.containers;
    if (bed === undefined) throw new Error('The fixture holds nothing to grow in.');
    const relabelled: GardenSpace = {
      ...SPACE,
      containers: [{ ...bed, label: 'Bed one' }],
    };
    const held = [heldSpace('row-space', SPACE.name, [BED])];

    expect(linkSpace(relabelled, CELL_KEY, held, { [bed.id]: bed.label })).toStrictEqual({
      space: 'row-space',
      location: PLACE_ROW,
      containers: { 'space-1-bed': 'row-bed' },
    });
  });

  it("names the space but no container where nothing wrote the container's older name down", () => {
    // The half that still works: the bed is recognised, so what it is for and
    // what the plants in it are doing still reach the account, and only the
    // container's own name has nothing to be written on.
    const [bed] = SPACE.containers;
    if (bed === undefined) throw new Error('The fixture holds nothing to grow in.');
    const relabelled: GardenSpace = { ...SPACE, containers: [{ ...bed, label: 'Bed one' }] };
    const held = [heldSpace('row-space', SPACE.name, [BED])];

    expect(linkSpace(relabelled, CELL_KEY, held, NO_ACCOUNT_NAMES)).toStrictEqual({
      space: 'row-space',
      location: PLACE_ROW,
      containers: {},
    });
  });

  it('names nothing where the gardener has no such space', () => {
    const held = [heldSpace('row-space', 'A bed somewhere else', [BED])];

    expect(linkSpace(SPACE, CELL_KEY, held, NO_ACCOUNT_NAMES)).toBeNull();
  });

  it('names nothing where the space is at another place', () => {
    const elsewhere: HeldSpace = {
      ...heldSpace('row-space', SPACE.name, [BED]),
      locations: { id: 'row-place-elsewhere', climate_cell_key: '51.51,-0.13' },
    };

    expect(linkSpace(SPACE, CELL_KEY, [elsewhere], NO_ACCOUNT_NAMES)).toBeNull();
  });

  it('names nothing where two rows answer to the same description', () => {
    const held = [
      heldSpace('row-space', SPACE.name, [BED]),
      heldSpace('row-twin', SPACE.name, [{ ...BED, id: 'row-twin-bed' }]),
    ];

    // Two beds alike in everything recorded are two beds this cannot tell
    // apart, and choosing one would be inventing a fact about the garden.
    expect(linkSpace(SPACE, CELL_KEY, held, NO_ACCOUNT_NAMES)).toBeNull();
  });

  it('names the space but no container where two containers are alike', () => {
    const held = [heldSpace('row-space', SPACE.name, [BED, { ...BED, id: 'row-bed-2' }])];

    // The space is still recognised, and a plant into that bed then finds no
    // identity and stays on the device. The rest of the space keeps working.
    expect(linkSpace(SPACE, CELL_KEY, held, NO_ACCOUNT_NAMES)).toStrictEqual({
      space: 'row-space',
      location: PLACE_ROW,
      containers: {},
    });
  });

  it('names nothing where the answer says the gardener owns nothing', () => {
    expect(linkSpace(SPACE, CELL_KEY, [], NO_ACCOUNT_NAMES)).toBeNull();
  });
});

describe('heldSpacesFrom', () => {
  it('reads the rows the database answered with', () => {
    const answered: unknown = JSON.parse(
      JSON.stringify([heldSpace('row-space', SPACE.name, [BED])]),
    );

    expect(heldSpacesFrom(answered)).toHaveLength(1);
  });

  it('reads nothing out of an answer it cannot understand', () => {
    // The client carries no generated database types, so an answer of the wrong
    // shape is a real possibility. It links nothing, which is what an answer
    // naming no matching space does too.
    expect(heldSpacesFrom([{ id: 'row-space' }])).toStrictEqual([]);
    expect(heldSpacesFrom(null)).toStrictEqual([]);
  });
});
