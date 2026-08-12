import { describe, expect, it } from 'vitest';

import { SEEDED_SEASON } from '../generated/seeded-season';
import { withSpacePurpose } from './season';

/**
 * Changing what a bed is for changes that and nothing else.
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
