import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import {
  LONGEST_MESSAGE_CHARS,
  leavesOnItsOwn,
  lingerFor,
  swipeHasBegun,
  takenBySwipe,
} from './dismiss';

/**
 * What a message does about going away, measured rather than watched.
 *
 * The captain's playtest of 11 September 2026 asked for two routes out and this
 * is where both of them are held to something: a duration that is long enough to
 * read and short enough to be a message, and a swipe that a scroll cannot make
 * by accident.
 */

/** The two figures the ladder is bounded by, restated here so a move is caught. */
const FLOOR_MS = 4000;
const CEILING_MS = 10000;

/** A sentence of exactly the length being asked about. */
function words(characters: number): string {
  return 'x'.repeat(characters);
}

describe('how long a message stands', () => {
  it('holds the shortest message for long enough to notice it', () => {
    expect(lingerFor('')).toBe(FLOOR_MS);
    expect(lingerFor('I could not save that')).toBe(FLOOR_MS);
  });

  it('counts everything a gardener has to read, not only the sentence', () => {
    // Two hundred characters over the ceiling either way, so the sum is what is
    // being measured rather than the longer of the two.
    const heading = words(120);
    const sentence = words(120);
    expect(lingerFor(heading)).toBeLessThan(lingerFor(heading, sentence));
  });

  it('gives a longer message longer, between the floor and the ceiling', () => {
    // 120 characters at 20 a second is 6 seconds, which is inside both bounds,
    // so this is the reading rate itself rather than either bound.
    expect(lingerFor(words(120))).toBe(6000);
  });

  it('never stands longer than the ceiling, however much is said', () => {
    expect(lingerFor(words(LONGEST_MESSAGE_CHARS * 10))).toBe(CEILING_MS);
  });

  it('never reaches the ceiling on a message this product can really raise', () => {
    // The bound is sized against the longest message the copy caps allow, so it
    // is a bound the arithmetic is checked against rather than one it meets.
    expect(lingerFor(words(LONGEST_MESSAGE_CHARS))).toBeLessThan(CEILING_MS);
  });

  it('is sized against the copy caps the design system publishes', () => {
    expect(LONGEST_MESSAGE_CHARS).toBe(
      tokens.renderRule.taskHeadlineMaxChars + tokens.renderRule.cardBodyMaxChars,
    );
  });
});

describe('a finger on a message', () => {
  it('takes the message away once it has travelled the width of a control', () => {
    expect(takenBySwipe(tokens.touch.min)).toBe(true);
    expect(takenBySwipe(-tokens.touch.min)).toBe(true);
  });

  it('leaves it standing where the finger barely moved', () => {
    expect(takenBySwipe(tokens.touch.min - 1)).toBe(false);
    expect(takenBySwipe(0)).toBe(false);
  });

  it('reads either direction alike, because the swipe names no side', () => {
    expect(takenBySwipe(120)).toBe(takenBySwipe(-120));
  });

  it('does not claim a press that wobbled', () => {
    expect(swipeHasBegun(2, 0)).toBe(false);
  });

  it('does not claim a scroll that began on the message', () => {
    expect(swipeHasBegun(20, 40)).toBe(false);
  });

  it('claims a finger travelling across the message', () => {
    expect(swipeHasBegun(40, 20)).toBe(true);
    expect(swipeHasBegun(-40, 20)).toBe(true);
  });

  it('claims the finger well before the message goes, so the travel can be drawn', () => {
    // A swipe that was only claimed at the moment it succeeded would jump rather
    // than follow the finger.
    expect(swipeHasBegun(tokens.touch.min, 0)).toBe(true);
  });
});

describe('which messages take themselves away', () => {
  it('lets go of a message that carries nothing to press', () => {
    expect(leavesOnItsOwn(false)).toBe(true);
  });

  it('keeps a message that carries the one control that would put it right', () => {
    expect(leavesOnItsOwn(true)).toBe(false);
  });
});
