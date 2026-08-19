import { describe, expect, it } from 'vitest';

import { SEEDED_SEASON } from '../generated/seeded-season';
import { withContainerLabel, withSpaceName, withSpacePurpose } from './season';

/**
 * Changing one answer about a bed changes that answer and nothing else.
 *
 * `garden-plot.html` promises it in the words the gardener is shown: "it changes
 * what I put in front of you next", and the card spells out what the word *next*
 * is carrying. "A bed that was for food and is now for flowers keeps its
 * radishes, its tasks and its diary", because a gardener changing this answer
 * "has every reason to fear the product will tidy the bed for them".
 *
 * So these are the cases that would break that promise: a planting dropped, a
 * day rewritten, a forecast replaced. Each one is a thing the season carries
 * that no purpose has any business touching.
 *
 * What the gardener calls a bed carries the same promise for the same reason. A
 * name is a word over a garden, so a bed that was called one thing and is now
 * called another keeps every plant, every job and every entry behind it, and a
 * mistyped name is corrected without the garden noticing.
 */

/** The seeded garden's own space, which the artefact says is for food. */
const SEEDED_SPACE = SEEDED_SEASON.spaces[0];
const SEEDED_SPACE_ID = SEEDED_SPACE?.id ?? '';

/** The one space of the season a call left behind, for a test that reads it back. */
function spaceAfter(wire: typeof SEEDED_SEASON): (typeof SEEDED_SEASON)['spaces'][number] {
  const [space] = wire.spaces;
  if (space === undefined) throw new Error('The seeded season names no space.');
  return space;
}

describe('changing what a space is for', () => {
  it('records the new answer on the space', () => {
    expect(spaceAfter(withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'flowers')).purpose).toBe(
      'flowers',
    );
  });

  it('keeps every planting the bed already has', () => {
    const after = withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'flowers');
    expect(spaceAfter(after).plantings).toEqual(SEEDED_SPACE?.plantings);
  });

  it('keeps the containers, the place and everything else about the space', () => {
    const after = withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'both');
    expect({ ...spaceAfter(after), purpose: SEEDED_SPACE?.purpose }).toEqual(SEEDED_SPACE);
  });

  it('rewrites no day of the season and no figure it was planned against', () => {
    const after = withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'trying_it');
    expect(after.days).toBe(SEEDED_SEASON.days);
    expect(after.forecast).toBe(SEEDED_SEASON.forecast);
    expect(after.climate).toBe(SEEDED_SEASON.climate);
    expect(after.crops).toBe(SEEDED_SEASON.crops);
  });

  it('leaves the season it was given untouched', () => {
    const before = SEEDED_SPACE?.purpose;
    withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'flowers');
    expect(SEEDED_SPACE?.purpose).toBe(before);
  });

  it('hands back the very same season for a space it does not hold', () => {
    // The same object and not an equal one, so the write that follows a change
    // never fires on a change that did not happen.
    expect(withSpacePurpose(SEEDED_SEASON, 'space-that-is-not-here', 'flowers')).toBe(
      SEEDED_SEASON,
    );
  });
});

/** The one thing the seeded space's plants grow in. */
const SEEDED_CONTAINER = SEEDED_SPACE?.containers[0];
const SEEDED_CONTAINER_ID = SEEDED_CONTAINER?.id ?? '';

describe('changing what the gardener calls a space', () => {
  it('records the new name on the space', () => {
    expect(spaceAfter(withSpaceName(SEEDED_SEASON, SEEDED_SPACE_ID, 'Back beds')).name).toBe(
      'Back beds',
    );
  });

  it('keeps everything else about the space, down to what is in it', () => {
    const after = withSpaceName(SEEDED_SEASON, SEEDED_SPACE_ID, 'Back beds');
    expect({ ...spaceAfter(after), name: SEEDED_SPACE?.name }).toEqual(SEEDED_SPACE);
  });

  it('rewrites no day of the season and no figure it was planned against', () => {
    const after = withSpaceName(SEEDED_SEASON, SEEDED_SPACE_ID, 'Back beds');
    expect(after.days).toBe(SEEDED_SEASON.days);
    expect(after.forecast).toBe(SEEDED_SEASON.forecast);
    expect(after.climate).toBe(SEEDED_SEASON.climate);
    expect(after.crops).toBe(SEEDED_SEASON.crops);
  });

  it('hands back the very same season for a space it does not hold', () => {
    expect(withSpaceName(SEEDED_SEASON, 'space-that-is-not-here', 'Back beds')).toBe(SEEDED_SEASON);
  });
});

describe('changing what the gardener calls one thing in a space', () => {
  it('records the new name on that container and on no other', () => {
    const after = withContainerLabel(
      SEEDED_SEASON,
      SEEDED_SPACE_ID,
      SEEDED_CONTAINER_ID,
      'Bed one',
    );
    expect(spaceAfter(after).containers.map((held) => held.label)).toStrictEqual(
      SEEDED_SPACE?.containers.map((held) =>
        held.id === SEEDED_CONTAINER_ID ? 'Bed one' : held.label,
      ),
    );
  });

  it('keeps every plant standing in it', () => {
    const after = withContainerLabel(
      SEEDED_SEASON,
      SEEDED_SPACE_ID,
      SEEDED_CONTAINER_ID,
      'Bed one',
    );
    expect(spaceAfter(after).plantings).toEqual(SEEDED_SPACE?.plantings);
  });

  it('hands back the very same season for a container the space does not hold', () => {
    expect(
      withContainerLabel(SEEDED_SEASON, SEEDED_SPACE_ID, 'a-bed-that-is-not-here', 'Bed one'),
    ).toBe(SEEDED_SEASON);
  });
});
