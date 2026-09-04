import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import {
  ACCOUNT_CLOSING,
  ACCOUNT_NAME,
  ALREADY_GONE,
  ASK_BEFORE_THIS_SPACE_GOES,
  ASK_BY_KIND,
  BACK_TO_YOUR_GARDEN,
  BLOCK_HEADING,
  COULD_NOT,
  DELETE_ACCOUNT_ROW,
  DELETE_SPACE_ROW,
  LAST_SPACE_ROW,
  NOTHING_TO_TAKE_OUT,
  PLACE_CLOSING,
  PLANT_CLOSING,
  ROW_NAME,
  SIGN_IN_STAYED,
  WORDS_BY_KIND,
  stillHereSentence,
  typeToBeSure,
} from './copy';

/**
 * Every word the product says before it takes something out, held to the voice
 * rules.
 *
 * The design system publishes most of these on
 * `component-confirm-destructive.html` and it publishes none of the six this
 * file extends it with, so this is the only thing checking those six. The rules
 * are `voice-rules.html`'s, and the one that matters most here is the ban on
 * *failed*, because a screen about deleting things is where a maintainer is most
 * tempted to write it.
 *
 * **The account's own closing sentence is checked as meaning and not only as
 * shape.** It is the captain's ruling of 24 August 2026 in the agent's voice: it
 * has to say the act cannot be undone, and it has to say that all of the
 * gardener's own information goes with it. Both halves are asserted, because a
 * later edit that softens either one would still pass every rule above.
 */

/** Every sentence this module can say, with the names filled in. */
const EVERY_SENTENCE: readonly string[] = [
  ACCOUNT_CLOSING,
  ACCOUNT_NAME,
  ALREADY_GONE,
  ASK_BEFORE_THIS_SPACE_GOES,
  BACK_TO_YOUR_GARDEN,
  BLOCK_HEADING,
  COULD_NOT,
  NOTHING_TO_TAKE_OUT,
  PLACE_CLOSING,
  PLANT_CLOSING,
  SIGN_IN_STAYED,
  DELETE_ACCOUNT_ROW.label,
  DELETE_ACCOUNT_ROW.under,
  DELETE_SPACE_ROW.label,
  DELETE_SPACE_ROW.under,
  LAST_SPACE_ROW.label,
  LAST_SPACE_ROW.under,
  ...Object.values(ROW_NAME),
  ...Object.values(ASK_BY_KIND).map((ask) => ask('the back beds')),
  ...Object.values(WORDS_BY_KIND).flatMap((words) => [words.act, words.working, words.wayBack]),
  stillHereSentence('The back beds'),
  typeToBeSure(WORDS_BY_KIND.account.act),
];

/**
 * The longest an instruction sentence may be, in words.
 *
 * The same eighteen `entitlement/copy.test.ts` holds its own extensions to, read
 * from the same sentence in the voice rules.
 */
const MAX_WORDS_PER_SENTENCE = 18;

/** Words the voice rules ban by name. */
const BANNED = [
  'error',
  'invalid',
  'failed',
  'oops',
  'whoops',
  'just',
  'simply',
  'please',
  'might',
  'sorry',
  'unfortunately',
];

describe('what the agent says before it takes something out', () => {
  it.each(EVERY_SENTENCE)('keeps every sentence under nineteen words: %s', (line) => {
    for (const sentence of line.split('.')) {
      const words = sentence.trim().split(/\s+/u).filter(Boolean);
      expect(words.length).toBeLessThanOrEqual(MAX_WORDS_PER_SENTENCE);
    }
  });

  it.each(EVERY_SENTENCE)('uses none of the words the voice rules ban: %s', (line) => {
    const words = line.toLowerCase().split(/[^a-z]+/u);
    expect(words.filter((word) => BANNED.includes(word))).toEqual([]);
  });

  it.each(EVERY_SENTENCE)('carries no exclamation mark and no em dash: %s', (line) => {
    expect(line).not.toContain('!');
    expect(line).not.toContain('—');
  });

  // `SIGN_IN_STAYED` is drawn on the sign-in screen's band rather than in a
  // card, and the design system publishes no cap for a band at all. It is held
  // to the card body's, which is the nearest published figure and the one it met
  // while it was a card.
  it.each([ACCOUNT_CLOSING, PLACE_CLOSING, PLANT_CLOSING, NOTHING_TO_TAKE_OUT, SIGN_IN_STAYED])(
    'keeps a body sentence inside the card body cap: %s',
    (line) => {
      expect(line.length).toBeLessThanOrEqual(tokens.renderRule.cardBodyMaxChars);
    },
  );

  it('says outright that deleting the account cannot be undone', () => {
    // The captain's own words on 24 August 2026 were that the confirmation
    // "states outright that it cannot be undone". This is the assertion that
    // holds the meaning rather than the wording: a rewrite is welcome and a
    // rewrite that stops saying it is not.
    expect(ACCOUNT_CLOSING.toLowerCase()).toContain('no way to undo');
  });

  it('says outright that all of the gardening information goes with it', () => {
    // The other half of the same ruling: "all of their gardening information is
    // deleted with it, with no restoring". The block above the sentence names
    // the spaces, the plants and the diary entries by count, and this sentence
    // is what covers every one of them at once.
    const said = ACCOUNT_CLOSING.toLowerCase();
    expect(said).toContain('every one of them');
    expect(said).toContain('the account itself');
    expect(said).toContain('get any of it back');
  });

  it('says what went and what is left where the sign-in stayed, and asks for nothing', () => {
    // The one sentence in this module that is not good news. The gardener's
    // garden really has gone, so it says so first and says what is still here
    // second, and it offers no press at all: it said "press again to finish it"
    // until 3 September 2026, and on a build carrying no engine address that
    // press could never work. See `removal/write.ts`.
    const said = SIGN_IN_STAYED.toLowerCase();
    expect(said).toContain('has gone');
    expect(said).toContain('none of it comes back');
    expect(said).toContain('still here');
    expect(said).not.toContain('press');
    expect(said).not.toContain('try again');
    // And it must not read as the other failure, which says nothing changed.
    expect(said).not.toContain('exactly as it was');
  });

  it('names the thing in the failure, and says it is exactly as it was', () => {
    // The one screen in the product where a failure is good news, so the
    // sentence has to be a statement about the garden rather than an apology.
    expect(stillHereSentence('The back beds')).toBe(
      'The back beds is still here, exactly as it was. Try again when you have signal.',
    );
  });

  it('deletes a place and takes out a thing standing in one', () => {
    // Two verbs and not one, because a gardener uses two. Nobody deletes a
    // radish, and nobody takes an account out.
    expect(ASK_BY_KIND.account('')).toBe('Delete your account?');
    expect(ASK_BY_KIND.space('the back beds')).toBe('Delete the back beds?');
    expect(ASK_BY_KIND.container('three grow bags')).toBe('Take out three grow bags?');
    expect(ASK_BY_KIND.planting('radish')).toBe('Take out the radish?');
  });

  it('names what stays on the way back, and never calls it cancelling', () => {
    // `Cancel` is a word about a window and this system has none. Every way back
    // is an answer to the ask instead.
    for (const words of Object.values(WORDS_BY_KIND)) {
      expect(words.wayBack.toLowerCase()).toContain('keep');
      expect(words.wayBack.toLowerCase()).not.toContain('cancel');
    }
  });
});
