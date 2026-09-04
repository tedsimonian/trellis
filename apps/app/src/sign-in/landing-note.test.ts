import { beforeEach, describe, expect, it } from 'vitest';

import { SIGN_IN_STAYED } from '../removal/copy';
import { ACCOUNT_STILL_CACHED } from '../sign-out';

import {
  clearLandingNote,
  openLandingNote,
  recordLandingNote,
  takeLandingNote,
} from './landing-note';

/**
 * The sentence a half-finished act leaves for the screen it lands on.
 *
 * Five things about it are load bearing and none is obvious from the functions
 * themselves: taking it clears it, a later act with nothing to say clears
 * nothing, where two sentences really are owed the first one stands, that
 * standing lasts as long as the act rather than as long as the process, and a
 * sentence can be taken back only by the run that left it.
 *
 * The second was the rule that was wrong first. A deletion leaves its sentence
 * and then ends the session, and ending the session is itself an act that
 * resolves with nothing to say, so reading that as an instruction to forget
 * wiped the sentence before the sign-in screen could ever read it.
 *
 * The fourth was the rule that was wrong next. Standing for ever is a different
 * claim from standing, and the two are only the same where a sign-in screen
 * really mounts: an act that could not end its session at all mounts none, so
 * its sentence sat here refusing every later act's until the process ended.
 *
 * The fifth was the rule that was wrong last, and it was wrong because it was
 * written as a comparison against the sentence rather than against the act. Two
 * runs of one act can be alive at once, both leave the same sentence, and a
 * value comparison cannot tell them apart, so the later run took back what the
 * earlier one still owed. That case is the last `describe` here.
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
  clearLandingNote();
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
});

describe('a sentence about an act that did not happen', () => {
  it('is taken back by the run that left it', () => {
    const run = openLandingNote();
    run.leave(NOTE);
    run.takeBack();

    // A sign-out whose session refused leaves the gardener on the screen they
    // pressed from, so nothing mounted to read this and the retry that works
    // reports nothing about Google at all.
    expect(takeLandingNote()).toBeNull();
  });

  it('leaves a graver one alone, because taking back is not emptying the band', () => {
    recordLandingNote(GRAVER);
    const run = openLandingNote();
    run.leave(NOTE);
    run.takeBack();

    // The sign-out inside a deletion is exactly this: it offers its own
    // sentence, is refused by the deletion's, and then takes back what it never
    // got to leave. Emptying the band would take the deletion's with it.
    expect(takeLandingNote()).toBe(GRAVER);
  });

  it('is not taken back by a run that never left it', () => {
    const held = openLandingNote();
    held.leave(NOTE);

    const other = openLandingNote();
    other.leave(NOTE);
    other.takeBack();

    // Defect 2 of the hand-off, in its smallest form. Both runs say the same
    // sentence, so a comparison against the sentence itself cannot tell the run
    // that is holding the band from the one that was refused it, and the sign-in
    // screen drew nothing at all.
    expect(takeLandingNote()).toBe(NOTE);
  });

  it('cannot take back a sentence a screen has already been given', () => {
    const run = openLandingNote();
    run.leave(NOTE);
    takeLandingNote();

    recordLandingNote(GRAVER);
    run.takeBack();

    // The hold goes with the sentence. A run whose session refuses long after
    // its own sentence was read on a screen would otherwise clear whatever a
    // later act had left in the band since.
    expect(takeLandingNote()).toBe(GRAVER);
  });
});

describe('a sentence nobody ever took', () => {
  it('does not outlive the act, because a session arriving ends it', () => {
    recordLandingNote(GRAVER);

    // The act that left it could not end its session, so no sign-in screen
    // mounted and nothing took it. What ends it instead is a session being
    // established, which is `use-session.ts`: whatever that act could not say,
    // this gardener is signed in now and it is not about them.
    clearLandingNote();

    expect(takeLandingNote()).toBeNull();
  });

  it('does not refuse the next act its own sentence', () => {
    recordLandingNote(GRAVER);
    clearLandingNote();

    recordLandingNote(NOTE);

    // The whole cost of the rule standing for ever: the next act to leave a
    // sentence was silently refused, and the log line naming the loser said one
    // sentence had outranked another when nobody had read either.
    expect(takeLandingNote()).toBe(NOTE);
  });
});
