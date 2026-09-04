import { typeToBeSure, WORDS_BY_KIND } from './copy';

import type { RemovalKind } from './ask';

/**
 * The words a gardener types before the account really goes.
 *
 * The captain asked for it on 3 September 2026: "when they click on delete my
 * account it shows a confirmation dialog where they have to type in Delete my
 * account in there and press ok to accept it This is to double make sure that
 * account isn't deleted by accident."
 *
 * **It is the account and nothing else.** The other three callers of
 * `component-confirm-destructive.html` take something out of a garden, and every
 * one of those acts leaves the diary behind and can be done again; this one is
 * the only act in the product that really deletes anything, which is what
 * `0037_before_something_is_gone.sql` is built around. So a typed name is what
 * separates the irreversible act from the three reversible ones rather than a
 * tax on all four, and `typedNameFor` answers null for the others.
 *
 * **The phrase is the act control's own label read back**, rather than a second
 * copy of the same three words: the gardener is asked to type what the button
 * under the field says, so a change to that label can never leave the field
 * asking for something no control on the screen names.
 *
 * The rule is here rather than in the screen because it is a decision, and
 * because it is the whole of what makes the act control inert: `useRemoval`
 * refuses to run while it does not hold, so the shut control is the drawing of a
 * refusal rather than the refusal itself.
 */

/** What one caller asks to be typed, and what it calls the field. */
export interface TypedName {
  /** What the field is asking for, drawn above it and read out as its name. */
  readonly label: string;
  /** The words that have to be typed. */
  readonly phrase: string;
}

/**
 * The typed name one caller asks for, or null where it asks for none.
 *
 * @param kind - Which of the four things is about to go.
 * @returns What to ask for, or null.
 */
export function typedNameFor(kind: RemovalKind): TypedName | null {
  if (kind !== 'account') return null;
  const phrase = WORDS_BY_KIND.account.act;
  return { label: typeToBeSure(phrase), phrase };
}

/**
 * Whether what has been typed is the phrase.
 *
 * **Case is ignored and so is whatever surrounds it**, on the captain's own
 * reasoning: a phone keyboard capitalises the first letter by itself, and
 * failing a gardener for that is a trap rather than a safeguard. The same goes
 * for the space a keyboard leaves after a word it completed.
 *
 * **Nothing else is forgiven, and a partial match is not a match.** Those two
 * forgivenesses are the ones the captain named, and each is something the phone
 * did rather than something the gardener meant; anything wider would start
 * forgiving the difference between a gardener who typed the words and one who
 * typed something near them, which is the whole thing this field is for.
 *
 * @param typed - What this caller asks for, or null where it asks for none.
 * @param value - What is in the field.
 * @returns True where the act may run.
 */
export function typedNameMatches(typed: TypedName | null, value: string): boolean {
  if (typed === null) return true;
  return value.trim().toLowerCase() === typed.phrase.trim().toLowerCase();
}
