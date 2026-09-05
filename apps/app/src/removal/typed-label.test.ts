import { describe, expect, it } from 'vitest';

import { typedNameRuns } from './typed-label';
import { typedNameFor } from './typed-name';

/**
 * The label's own marking, read against the label the account really asks for.
 *
 * The runs are derived rather than written, so the claim worth holding is that
 * they still add back up to the sentence and that exactly one of them is the
 * phrase: a marking that dropped a word would change what the field asks for,
 * and a marking that found the wrong words would point a gardener at prose.
 */

describe('marking the words that have to be typed', () => {
  it('marks the phrase and nothing else, over the account label the product ships', () => {
    const typed = typedNameFor('account');
    if (typed === null) throw new Error('The account asks for a typed name.');

    const runs = typedNameRuns(typed);

    expect(runs.filter((run) => run.marked).map((run) => run.text)).toStrictEqual([typed.phrase]);
  });

  it('leaves the sentence exactly as it was, so nothing is added or lost', () => {
    const typed = typedNameFor('account');
    if (typed === null) throw new Error('The account asks for a typed name.');

    const runs = typedNameRuns(typed);

    expect(runs.map((run) => run.text).join('')).toBe(typed.label);
  });

  it('draws no empty run where the phrase opens or closes the sentence', () => {
    const runs = typedNameRuns({ label: 'Delete my account now', phrase: 'Delete my account' });

    expect(runs).toStrictEqual([
      { text: 'Delete my account', marked: true },
      { text: ' now', marked: false },
    ]);
  });

  it('marks nothing at all where the sentence does not hold the phrase', () => {
    // Unreachable through `typedNameFor`, which builds the label around the
    // phrase. Marking the wrong words would be worse than marking none.
    const runs = typedNameRuns({ label: 'Type it to be sure', phrase: 'Delete my account' });

    expect(runs).toStrictEqual([{ text: 'Type it to be sure', marked: false }]);
  });
});
