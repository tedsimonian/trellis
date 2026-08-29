import { describe, expect, it } from 'vitest';

import { JUDGEMENT_CASES, type JudgementCase } from './judgement.js';
import { candidateOrdinal } from './prompt.js';
import { scoreJudgement } from './probe.js';
import { stubAdapter, type StubAnswer } from './registry.test-helper.js';
import { REVIEW_MAX_OUTPUT_TOKENS } from './review.js';

/**
 * The one thing about the scorer no live run can be relied on to show.
 *
 * A gateway outage is not something a probe run can be asked for, so the
 * difference between a round the provider never answered and a round the model
 * got wrong is proved here, against a scripted adapter, rather than waited for.
 */

/** The one case each round of these tests puts, so a run is one call. */
const ONE_ROUND = 1;

/** The first case in the set, which is the one a single-round score puts first. */
function firstCase(): JudgementCase {
  const [first] = JUDGEMENT_CASES;
  if (first === undefined) throw new Error('the judgement set is empty');
  return first;
}

/**
 * The verdicts one case expects, in the ordinals the prompt gives the model.
 *
 * Built from the case rather than typed out, so a case added to the set is
 * answered correctly here without this file being edited: what these tests
 * measure is the outcome the scorer records, not the cases themselves.
 */
function rightAnswer(judgementCase: JudgementCase): StubAnswer {
  return {
    kind: 'object',
    value: {
      verdicts: judgementCase.candidates.map((candidate, index) => ({
        candidate_id: candidateOrdinal(index),
        verdict: judgementCase.expected[candidate.id],
        reason: 'the fixture says so',
      })),
    },
  };
}

/** The same batch with every verdict inverted, which is a model answering wrongly. */
function wrongAnswer(judgementCase: JudgementCase): StubAnswer {
  return {
    kind: 'object',
    value: {
      verdicts: judgementCase.candidates.map((candidate, index) => ({
        candidate_id: candidateOrdinal(index),
        verdict: judgementCase.expected[candidate.id] === 'approved' ? 'vetoed' : 'approved',
        reason: 'the fixture says so',
      })),
    },
  };
}

/** Every case after the first, answered correctly, so only the first varies. */
function restAnsweredRight(): readonly StubAnswer[] {
  return JUDGEMENT_CASES.slice(1).map((judgementCase) => rightAnswer(judgementCase));
}

/** Scores one round of every case, answering each with the script in turn. */
async function scoreWith(answers: readonly StubAnswer[]) {
  return scoreJudgement(stubAdapter(answers), 'v/scored', REVIEW_MAX_OUTPUT_TOKENS, ONE_ROUND);
}

describe('the judgement scorer', () => {
  it('records a round the provider never answered as unanswered, and leaves it out', async () => {
    const { score } = await scoreWith([
      { kind: 'failure', failure: 'call_failed' },
      ...restAnsweredRight(),
    ]);

    // The denominator is what the model was really asked, so the lost round
    // neither helps it nor hurts it: this is a perfect score over five rounds
    // rather than five out of six.
    expect(score.unanswered).toBe(1);
    expect(score.answered).toBe(JUDGEMENT_CASES.length - 1);
    expect(score.correct).toBe(JUDGEMENT_CASES.length - 1);
    expect(score.outcomes).toHaveLength(JUDGEMENT_CASES.length);

    // The round is kept and marked rather than dropped, so which case the
    // gateway swallowed is still readable off the record.
    const lost = score.outcomes[0];
    expect(lost?.case).toBe(firstCase().id);
    expect(lost?.outcome).toBe('unanswered');
    expect(lost?.detail).toBe('scripted failure');
  });

  it('records an answer that broke its own schema as wrong, because the model did answer', async () => {
    const { score } = await scoreWith([
      { kind: 'failure', failure: 'output_rejected' },
      ...restAnsweredRight(),
    ]);

    expect(score.unanswered).toBe(0);
    expect(score.answered).toBe(JUDGEMENT_CASES.length);
    expect(score.correct).toBe(JUDGEMENT_CASES.length - 1);
    expect(score.outcomes[0]?.outcome).toBe('wrong');
  });

  it('records a wrong verdict as wrong, and says what it said instead', async () => {
    const { score, failed } = await scoreWith([wrongAnswer(firstCase()), ...restAnsweredRight()]);

    expect(score.unanswered).toBe(0);
    expect(score.correct).toBe(JUDGEMENT_CASES.length - 1);
    expect(score.outcomes[0]?.outcome).toBe('wrong');
    expect(failed[0]).toContain('wrong');
    expect(failed[0]).toContain(firstCase().id);
  });

  it('names an unanswered round as such in the operator report, never as a miss', async () => {
    const { failed } = await scoreWith([
      { kind: 'failure', failure: 'call_failed' },
      ...restAnsweredRight(),
    ]);

    expect(failed).toHaveLength(1);
    expect(failed[0]).toContain('unanswered');
  });

  it('measures nothing where every round failed at the provider', async () => {
    const { score } = await scoreWith(
      JUDGEMENT_CASES.map(() => ({ kind: 'failure', failure: 'call_failed' }) as const),
    );

    // Not a score of nought. The router reads an empty denominator as a model
    // that was never scored, which is what stops a total outage admitting a
    // model that a low bar would otherwise let through.
    expect(score.answered).toBe(0);
    expect(score.correct).toBe(0);
    expect(score.unanswered).toBe(JUDGEMENT_CASES.length);
  });
});
