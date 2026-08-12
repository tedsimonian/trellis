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
const SEEDED_SPACE_ID = SEEDED_SEASON.space.id;

describe('changing what a space is for', () => {
  it('records the new answer on the space', () => {
    expect(withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'flowers').space.purpose).toBe(
      'flowers',
    );
  });

  it('keeps every planting the bed already has', () => {
    const after = withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'flowers');
    expect(after.space.plantings).toEqual(SEEDED_SEASON.space.plantings);
  });

  it('keeps the containers, the place and everything else about the space', () => {
    const after = withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'both');
    expect({ ...after.space, purpose: SEEDED_SEASON.space.purpose }).toEqual(SEEDED_SEASON.space);
  });

  it('rewrites no day of the season and no figure it was planned against', () => {
    const after = withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'trying_it');
    expect(after.days).toBe(SEEDED_SEASON.days);
    expect(after.forecast).toBe(SEEDED_SEASON.forecast);
    expect(after.climate).toBe(SEEDED_SEASON.climate);
    expect(after.crops).toBe(SEEDED_SEASON.crops);
  });

  it('leaves the season it was given untouched', () => {
    const before = SEEDED_SEASON.space.purpose;
    withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'flowers');
    expect(SEEDED_SEASON.space.purpose).toBe(before);
  });

  it('hands back the very same season for a space it does not hold', () => {
    // The same object and not an equal one, so the write that follows a change
    // never fires on a change that did not happen.
    expect(withSpacePurpose(SEEDED_SEASON, 'space-that-is-not-here', 'flowers')).toBe(
      SEEDED_SEASON,
    );
  });
});
