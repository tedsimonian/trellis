import { describe, expect, it } from 'vitest';

import { recordLandingNote, takeLandingNote } from './landing-note';

/**
 * The sentence a half-finished sign-out leaves for the screen it lands on.
 *
 * Two things about it are load bearing and neither is obvious from the two
 * functions: taking it clears it, and a second sign-out overwrites the first
 * rather than queueing behind it.
 */

/** The sentence `sign-out.ts` leaves when Google kept the account. */
const NOTE = 'I signed you out, but Google still remembers this account on this phone.';

describe('the landing note', () => {
  it('has nothing to say until a sign-out leaves something', () => {
    expect(takeLandingNote()).toBeNull();
  });

  it('hands over what was left', () => {
    recordLandingNote(NOTE);

    expect(takeLandingNote()).toBe(NOTE);
  });

  it('says it once and not twice', () => {
    recordLandingNote(NOTE);
    takeLandingNote();

    // The sentence is about one sign-out. Saying it again on the next visit to
    // this screen would be the app repeating a fact that is no longer new.
    expect(takeLandingNote()).toBeNull();
  });

  it('keeps only the newer of two, because there cannot be two to talk about', () => {
    recordLandingNote(NOTE);
    recordLandingNote(null);

    // A first sign-out either ended the session, in which case there was no
    // second, or it did not, in which case it left nothing here.
    expect(takeLandingNote()).toBeNull();
  });
});
