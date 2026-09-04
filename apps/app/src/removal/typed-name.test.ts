import { describe, expect, it } from 'vitest';

import { WORDS_BY_KIND, typeToBeSure } from './copy';
import { typedNameFor, typedNameMatches } from './typed-name';

/**
 * The second lock on the one act in the product that really deletes anything.
 *
 * The captain asked for it on 3 September 2026 and named the two things it has
 * to forgive, so those two are measured here rather than described: a phone
 * keyboard capitalises the first letter on its own, and it leaves a space after
 * a word it completed. Everything else it must refuse, and a partial match most
 * of all, because forgiving that would make the field a formality.
 */

/** What the account asks to be typed, which is the act control's own label. */
const PHRASE = WORDS_BY_KIND.account.act;

describe('which callers ask for a typed name', () => {
  it('asks the account, because it is the one act that cannot be undone', () => {
    expect(typedNameFor('account')).toStrictEqual({
      label: typeToBeSure(PHRASE),
      phrase: PHRASE,
    });
  });

  it.each(['space', 'container', 'planting'] as const)(
    'asks nothing of %s, which keeps the diary and can be done again',
    (kind) => {
      expect(typedNameFor(kind)).toBeNull();
    },
  );

  it('asks for the words on the control under the field, rather than a second copy of them', () => {
    // The one claim that stops the field and the button drifting apart: read the
    // label off the phrase rather than off a string written here.
    expect(typedNameFor('account')?.label).toContain(PHRASE);
  });
});

describe('what counts as the phrase', () => {
  it('takes it exactly as the control writes it', () => {
    expect(typedNameMatches(typedNameFor('account'), PHRASE)).toBe(true);
  });

  it.each([
    ['the capital a phone keyboard adds by itself', 'Delete My Account'],
    ['every letter lower case', 'delete my account'],
    ['every letter upper case', 'DELETE MY ACCOUNT'],
    ['a space the keyboard left after the last word', 'Delete my account '],
    ['a space before it as well', '  Delete my account  '],
    ['both at once, which is what a real keyboard does', 'delete my account '],
  ])('forgives %s', (_why, typed) => {
    expect(typedNameMatches(typedNameFor('account'), typed)).toBe(true);
  });

  it.each([
    ['nothing typed at all', ''],
    ['only what fits so far', 'Delete my'],
    ['the phrase with something after it', 'Delete my account now'],
    ['the phrase with something before it', 'Please Delete my account'],
    ['a word missing from the middle', 'Delete account'],
    ['the space inside it gone', 'Deletemyaccount'],
    ['a different act', 'Delete this space'],
  ])('refuses %s', (_why, typed) => {
    expect(typedNameMatches(typedNameFor('account'), typed)).toBe(false);
  });
});

describe('a caller that asks for no typed name', () => {
  it('is answered whatever is in the field, because there is no field', () => {
    // The three that ask for nothing are armed from the moment the screen is
    // drawn, which is what keeps the rule one rule rather than one per caller.
    expect(typedNameMatches(null, '')).toBe(true);
    expect(typedNameMatches(null, 'anything at all')).toBe(true);
  });
});
