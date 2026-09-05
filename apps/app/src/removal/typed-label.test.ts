import { describe, expect, it } from 'vitest';

import { typedNameLines } from './typed-label';
import { typedNameFor } from './typed-name';

/**
 * The label's own marking, read against the label the account really asks for.
 *
 * The lines are derived rather than written, so the claim worth holding is that
 * they still add back up to the sentence and that exactly one of them is the
 * phrase: a marking that dropped a word would change what the field asks for,
 * and a marking that found the wrong words would point a gardener at prose.
 */

describe('marking the words that have to be typed', () => {
  it('marks the phrase and nothing else, over the account label the product ships', () => {
    const typed = typedNameFor('account');
    if (typed === null) throw new Error('The account asks for a typed name.');

    const lines = typedNameLines(typed);

    expect(lines.filter((line) => line.marked).map((line) => line.text)).toStrictEqual([
      typed.phrase,
    ]);
  });

  it('leaves the sentence exactly as it was, so nothing is added or lost', () => {
    const typed = typedNameFor('account');
    if (typed === null) throw new Error('The account asks for a typed name.');

    const lines = typedNameLines(typed);

    expect(lines.map((line) => line.text).join('')).toBe(typed.label);
  });

  it('draws the phrase alone on the last line, which is what puts it over the field', () => {
    // The property the drawing rests on, and the reason `typeToBeSure` closes
    // its sentence on the phrase: a label holding the phrase in the middle would
    // draw the words after it on a third line, under the words to copy.
    const typed = typedNameFor('account');
    if (typed === null) throw new Error('The account asks for a typed name.');

    const lines = typedNameLines(typed);

    expect(lines).toHaveLength(2);
    expect(lines[1]).toStrictEqual({ text: typed.phrase, marked: true });
    expect(lines[0]?.marked).toBe(false);
  });

  it('draws no empty line where the phrase opens or closes the sentence', () => {
    const lines = typedNameLines({ label: 'Delete my account now', phrase: 'Delete my account' });

    expect(lines).toStrictEqual([
      { text: 'Delete my account', marked: true },
      { text: ' now', marked: false },
    ]);
  });

  it('marks nothing at all where the sentence does not hold the phrase', () => {
    // Unreachable through `typedNameFor`, which builds the label around the
    // phrase. Marking the wrong words would be worse than marking none.
    const lines = typedNameLines({ label: 'Type it to be sure', phrase: 'Delete my account' });

    expect(lines).toStrictEqual([{ text: 'Type it to be sure', marked: false }]);
  });
});
