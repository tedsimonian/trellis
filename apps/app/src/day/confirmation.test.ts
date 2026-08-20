import { describe, expect, it } from 'vitest';

import { confirmationOf, isConfirmation } from './confirmation';
import { candidateOf, seasonOf, taskOf, METRIC } from './season.test-helper';

/**
 * The two questions the day hands over, and what each one is about.
 *
 * `voice-confirmation.html` is what these hold in place: two degrees rather than
 * a boolean, and no third answer that lets the gardener dodge.
 *
 * The engine asks two of them now. One is about a job whose window closed with
 * nothing said, and its answer is filed against that job. The other is about the
 * plant itself, and its answer is filed against the question, because there is
 * nothing underneath it and what it settles is where the plant stands.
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

/** The question about the plant, which asks the gardener to go and look. */
const LOOK = {
  id: 'question-shoots',
  from: '2026-08-07',
  to: '2026-08-14',
  asksAboutThePlant: 'germinated',
} as const;

/** A season holding the missed job on one day and both questions on another. */
const SEASON = seasonOf([
  { date: '2026-08-05', released: [candidateOf(MISSED)] },
  { date: '2026-08-07', released: [candidateOf(QUESTION), candidateOf(LOOK)] },
]);

describe('telling a question from work', () => {
  it('knows the family off the template, not off a flag', () => {
    expect(isConfirmation(taskOf(QUESTION))).toBe(true);
    expect(isConfirmation(taskOf(LOOK))).toBe(true);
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

describe('the question about the plant', () => {
  it('is told from the other by the template, and says which it is', () => {
    // Both are in the `observe.confirm` family, so the family cannot tell them
    // apart and nothing here tries: `asks` is what the card reads.
    expect(confirmationOf(taskOf(LOOK), SEASON, METRIC)?.asks).toBe('plant');
    expect(confirmationOf(taskOf(QUESTION), SEASON, METRIC)?.asks).toBe('job');
  });

  it('is answered about itself, because there is nothing underneath it', () => {
    const asked = confirmationOf(taskOf(LOOK), SEASON, METRIC);

    expect(asked?.subject?.id).toBe(LOOK.id);
    expect(asked?.question.id).toBe(LOOK.id);
  });

  it('offers two answers and neither of them is a no', () => {
    // "I can see it" and "Not yet". The middle degree that would carry the most
    // information, part of a row up and part not, has nowhere at all to be
    // filed: a planting stands on one stage and cannot stand on two.
    const asked = confirmationOf(taskOf(LOOK), SEASON, METRIC);

    expect(asked?.degrees.map((degree) => degree.label)).toStrictEqual(['I can see it', 'Not yet']);
    expect(asked?.degrees.map((degree) => degree.settles)).toStrictEqual(['done', 'not-yet']);
  });

  it('puts the record own question on the card, whole', () => {
    // The contract the whole family rests on: the rule carries the crop record's
    // own prompt and nothing writes a second one. A card that shortened it would
    // be the product rewording a curated question.
    const card = taskOf(LOOK);

    expect(card.card_body).toBe('Is the shoulder of a root showing at the soil surface?');
  });
});
