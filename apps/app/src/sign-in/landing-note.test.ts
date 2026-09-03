import { beforeEach, describe, expect, it } from 'vitest';

import { SIGN_IN_STAYED } from '../removal/copy';
import { ACCOUNT_STILL_CACHED } from '../sign-out';

import { recordLandingNote, takeLandingNote } from './landing-note';

/**
 * The sentence a half-finished act leaves for the screen it lands on.
 *
 * Three things about it are load bearing and none is obvious from the two
 * functions: taking it clears it, a later act with nothing to say clears
 * nothing, and where two sentences really are owed the first one stands.
 *
 * The middle one is the rule that was wrong. A deletion leaves its sentence and
 * then ends the session, and ending the session is itself an act that resolves
 * with nothing to say, so reading that as an instruction to forget wiped the
 * sentence before the sign-in screen could ever read it.
 */

/**
 * The two sentences in the whole product that can reach this band, taken from
 * the modules that own them rather than written again here: the precedence is
 * between these two and nothing else, so a copy of either would let this file
 * go on agreeing with itself after one of them moved.
 */
const NOTE = ACCOUNT_STILL_CACHED;
const GRAVER = SIGN_IN_STAYED;

beforeEach(() => {
  takeLandingNote();
});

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

  it('is not cleared by a later act that has nothing to say', () => {
    recordLandingNote(GRAVER);
    recordLandingNote(null);

    // One act leaves several of these, because it is several calls and each can
    // fail on its own. A deletion leaves its sentence and then ends the session,
    // and that sign-out resolves with nothing to say; reading that as an
    // instruction to forget wiped the sentence before anybody read it.
    expect(takeLandingNote()).toBe(GRAVER);
  });

  it('keeps the sentence already waiting where a second one is owed', () => {
    recordLandingNote(GRAVER);
    recordLandingNote(NOTE);

    // Only one band is drawn. The first was left by the earliest thing that
    // could not be finished, so it names the deepest fact still standing, and
    // the later one is about this handset alone.
    expect(takeLandingNote()).toBe(GRAVER);
  });

  it('says the next sentence once the waiting one has been taken', () => {
    recordLandingNote(GRAVER);
    takeLandingNote();

    recordLandingNote(NOTE);

    // Standing is not the same as blocking. Nothing survives the screen the act
    // lands on, so the next act starts with the band empty.
    expect(takeLandingNote()).toBe(NOTE);
  });
});
