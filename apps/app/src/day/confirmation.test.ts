import { describe, expect, it } from 'vitest';

import { confirmationOf, isConfirmation } from './confirmation';
import { candidateOf, seasonOf, taskOf, METRIC } from './season.test-helper';

/**
 * The question the day hands over, and the job underneath it.
 *
 * `voice-confirmation.html` is what these hold in place: two degrees rather than
 * a boolean, both of them about the missed job, and no third answer that lets
 * the gardener dodge.
 */

/** The job whose window closed with nothing said. */
const MISSED = { id: 'job-water', from: '2026-08-05', to: '2026-08-06' } as const;

/** The question about it. */
const QUESTION = {
  id: 'question-water',
  from: '2026-08-07',
  to: '2026-08-10',
  asksAbout: MISSED.id,
} as const;

/** A season holding the missed job on one day and the question about it on another. */
const SEASON = seasonOf([
  { date: '2026-08-05', released: [candidateOf(MISSED)] },
  { date: '2026-08-07', released: [candidateOf(QUESTION)] },
]);

describe('telling a question from work', () => {
  it('knows the family off the template, not off a flag', () => {
    expect(isConfirmation(taskOf(QUESTION))).toBe(true);
    expect(isConfirmation(taskOf(MISSED))).toBe(false);
  });

  it('answers null for ordinary work', () => {
    expect(confirmationOf(taskOf(MISSED), SEASON, METRIC)).toBeNull();
  });
});

describe('the answers a question offers', () => {
  it('offers two degrees and never a third', () => {
    // The design system allows two for a genuinely binary fact and three
    // otherwise, and bans four outright. Whether a job happened is binary, and a
    // third button here would be the "not sure" its own do-not column names.
    const confirmation = confirmationOf(taskOf(QUESTION), SEASON, METRIC);

    expect(confirmation?.degrees).toHaveLength(2);
  });

  it('settles the job with one of them and closes the record with the other', () => {
    const confirmation = confirmationOf(taskOf(QUESTION), SEASON, METRIC);

    expect(confirmation?.degrees.map((degree) => degree.settles)).toEqual(['done', 'declined']);
  });

  it('names the job it asks about rather than itself', () => {
    // The whole reason the question exists. An answer filed against the question
    // would settle the question and leave the gap in the record exactly where it
    // was, which is what the engine asked to close.
    const confirmation = confirmationOf(taskOf(QUESTION), SEASON, METRIC);

    expect(confirmation?.subject?.id).toBe(MISSED.id);
    expect(confirmation?.question.id).toBe(QUESTION.id);
  });

  it('stays drawable when the season no longer holds the job', () => {
    // A log written against an older season can name a job this build has never
    // heard of. The words on the card are still true and there is nowhere to
    // file the answer, which is the honest state rather than a crash.
    const orphaned = seasonOf([{ date: '2026-08-07', released: [candidateOf(QUESTION)] }]);

    expect(confirmationOf(taskOf(QUESTION), orphaned, METRIC)?.subject).toBeNull();
  });
});
