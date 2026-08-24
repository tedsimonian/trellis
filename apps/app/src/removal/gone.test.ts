import { describe, expect, it } from 'vitest';

import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { isTheOnlySpace, withoutRemoved } from './gone';

/**
 * The garden with the thing the gardener took out no longer in it.
 *
 * This is the receipt `component-confirm-destructive.html` asks for: "The screen
 * closes onto the surface the thing used to be on, and the thing is not there."
 * So the device drops it outright rather than drawing it in some spent state,
 * and the account's own archive mark is what stops it coming back on the next
 * handset. See `0037_before_something_is_gone.sql`.
 */

const SPACE_ID = 'space-minneapolis-app-seed';
const BED = 'back-raised-bed';

/**
 * One space of a season, by its place in the list.
 *
 * A season names at least one space, but the wire shape says so as an array
 * rather than as a type, so the read is stated once here and throws rather than
 * every case carrying a guard the fixtures make untrue.
 *
 * @param wire - The season being read.
 * @param at - Which space, counting from the first.
 * @returns That space.
 */
function spaceAt(wire: WireSeededSeason, at: number): WireSeededSeason['spaces'][number] {
  const space = wire.spaces[at];
  if (space === undefined) throw new Error('This season holds no space there.');
  return space;
}

/** The seeded garden with a second space beside it, for the cases that need two. */
function twoSpaces(): WireSeededSeason {
  const one = spaceAt(SEEDED_SEASON, 0);
  return { ...SEEDED_SEASON, spaces: [one, { ...one, id: 'second', name: 'Front bed' }] };
}

describe('taking one space out', () => {
  it('drops the space and everything standing in it', () => {
    const left = withoutRemoved(twoSpaces(), { kind: 'space', spaceId: SPACE_ID });
    expect(left.spaces.map((space) => space.id)).toStrictEqual(['second']);
  });

  it('refuses the only space there is, and hands the season straight back', () => {
    // A season names at least one garden space, which `spacesOf` states as a
    // type rather than as a check, so a season with none cannot be read back at
    // all. The row that opens the screen says so first; this is the second guard
    // on the same rule at the point the season is written.
    const wire = SEEDED_SEASON;
    expect(isTheOnlySpace(wire)).toBe(true);
    expect(withoutRemoved(wire, { kind: 'space', spaceId: SPACE_ID })).toBe(wire);
  });
});

describe('taking one container out', () => {
  it('drops the container and the plants that were standing in it', () => {
    // Both radish sowings and the basil are in the bed; the tomatoes are in the
    // grow bags and stay exactly where they were.
    const left = withoutRemoved(SEEDED_SEASON, {
      kind: 'container',
      spaceId: SPACE_ID,
      containerId: BED,
    });
    const space = spaceAt(left, 0);
    expect(space.containers.map((container) => container.id)).toStrictEqual(['grow-bags']);
    expect(space.plantings.map((planting) => planting.id)).toStrictEqual([
      'planting-cherry-tomato',
    ]);
  });
});

describe('taking one plant out', () => {
  it('drops that plant and leaves the container it stood in', () => {
    const left = withoutRemoved(SEEDED_SEASON, {
      kind: 'planting',
      spaceId: SPACE_ID,
      plantingId: 'planting-basil',
    });
    const space = spaceAt(left, 0);
    expect(space.plantings.map((planting) => planting.id)).not.toContain('planting-basil');
    expect(space.containers).toHaveLength(2);
  });

  it('leaves the plant standing in every other space alone', () => {
    const left = withoutRemoved(twoSpaces(), {
      kind: 'planting',
      spaceId: SPACE_ID,
      plantingId: 'planting-basil',
    });
    const other = spaceAt(left, 1);
    expect(other.plantings.map((planting) => planting.id)).toContain('planting-basil');
  });
});

describe('a removal the garden has already lost', () => {
  it('hands the very same season back, so nothing is stored and nothing is rebuilt', () => {
    // The screen is pushed over a tab that goes on rebuilding its own garden, so
    // the same bed can be taken out on another handset while this one is open.
    // Identity is what tells that apart from a real change.
    for (const removal of [
      { kind: 'space', spaceId: 'gone' },
      { kind: 'container', spaceId: SPACE_ID, containerId: 'gone' },
      { kind: 'planting', spaceId: SPACE_ID, plantingId: 'gone' },
    ] as const) {
      expect(withoutRemoved(twoSpaces(), removal)).toStrictEqual(twoSpaces());
    }
  });

  it('hands the season back untouched for the account, which is not a change to one garden', () => {
    // Everything on this handset goes with the session instead, through the
    // third act of `performSignOut`.
    const wire = twoSpaces();
    expect(withoutRemoved(wire, { kind: 'account' })).toBe(wire);
  });
});
