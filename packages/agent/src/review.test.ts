import { describe, expect, it } from 'vitest';

import { JUDGEMENT_CASES, type JudgementCase } from './judgement.js';
import { candidateOrdinal } from './prompt.js';
import {
  batchMismatch,
  createTaskBatchReviewer,
  REVIEW_TEMPERATURE,
  reviewResponseSchema,
  verdictCounts,
  verdictsAgainstCandidates,
} from './review.js';
import { everyPurpose, registryOf, stubAdapter, STUB_USAGE } from './registry.test-helper.js';

/**
 * The first judgement case, reused here as an ordinary batch to review.
 *
 * Through a function rather than an indexed access with a guard beside it,
 * because a guard at module scope does not narrow inside the closures below.
 */
function firstCase(): JudgementCase {
  const first = JUDGEMENT_CASES[0];
  if (first === undefined) throw new Error('the judgement set is empty');
  return first;
}

const CASE = firstCase();

/** A clock that does not move, because nothing here is timing anything. */
const now = () => new Date('2027-05-18T07:00:00Z');

/**
 * A well-formed answer to `CASE`, as a model would return it.
 *
 * Against the ordinals the prompt gives it, because that is what the reviewer is
 * asked to echo. A test answering with the candidates' own keys would be testing
 * a response the model is never asked for.
 */
function answerFor(verdict: 'approved' | 'vetoed'): { verdicts: unknown[] } {
  return {
    verdicts: CASE.candidates.map((_candidate, index) => ({
      candidate_id: candidateOrdinal(index),
      verdict,
      reason: 'a reason',
    })),
  };
}

describe('what the response schema will accept', () => {
  it('refuses a verdict outside the two the enumeration declares', () => {
    const parsed = reviewResponseSchema.safeParse({
      verdicts: [{ candidate_id: 'c-1', verdict: 'maybe', reason: 'unsure' }],
    });
    expect(parsed.success).toBe(false);
  });

  it('refuses an extra key, which is how a field nobody validates arrives', () => {
    const parsed = reviewResponseSchema.safeParse({
      verdicts: [{ candidate_id: 'c-1', verdict: 'vetoed', reason: 'no', promote: true }],
    });
    expect(parsed.success).toBe(false);
  });
});

describe('whether the response is about the batch that was sent', () => {
  it('refuses a verdict against a candidate nobody asked about', () => {
    const verdicts = CASE.candidates.map((_candidate, index) => ({
      candidate_id: candidateOrdinal(index),
      verdict: 'approved' as const,
      reason: 'r',
    }));
    verdicts.push({ candidate_id: '99', verdict: 'approved', reason: 'r' });
    expect(batchMismatch(verdicts, CASE.candidates)).toContain('99');
  });

  it('refuses a batch with a candidate left unjudged', () => {
    const verdicts = [
      { candidate_id: candidateOrdinal(0), verdict: 'approved' as const, reason: 'r' },
    ];
    expect(batchMismatch(verdicts, CASE.candidates)).toContain('verdicts for');
  });

  it('refuses the same candidate judged twice', () => {
    const first = candidateOrdinal(0);
    const verdicts = [
      { candidate_id: first, verdict: 'approved' as const, reason: 'r' },
      { candidate_id: first, verdict: 'vetoed' as const, reason: 'r' },
    ];
    expect(batchMismatch(verdicts, CASE.candidates)).toContain('two verdicts');
  });

  it('maps the ordinals back onto the candidates they name', () => {
    // The other half of the ordinal. Nothing outside this package ever sees
    // one, so a stored verdict still names the candidate row it judged.
    const verdicts = CASE.candidates.map((_candidate, index) => ({
      candidate_id: candidateOrdinal(index),
      verdict: 'approved' as const,
      reason: 'r',
    }));
    expect(verdictsAgainstCandidates(verdicts, CASE.candidates).map((v) => v.candidate_id)).toEqual(
      CASE.candidates.map((candidate) => candidate.id),
    );
  });

  it('counts the verdicts for the run record', () => {
    expect(
      verdictCounts([
        { candidate_id: 'a', verdict: 'approved', reason: 'r' },
        { candidate_id: 'b', verdict: 'vetoed', reason: 'r' },
        { candidate_id: 'c', verdict: 'vetoed', reason: 'r' },
      ]),
    ).toEqual({ approved: 1, vetoed: 2 });
  });
});

describe('the review pass', () => {
  it('returns the verdicts and an agent_runs row carrying what was spent', async () => {
    const registry = registryOf([{ id: 'v/model' }], everyPurpose(['v/model']));
    const adapter = stubAdapter([{ kind: 'object', value: answerFor('approved') }]);
    const outcome = await createTaskBatchReviewer({ registry, adapter, now }).review(
      CASE.candidates,
      CASE.context,
    );
    expect(outcome.result.ok).toBe(true);
    // Named against the candidates rather than the ordinals the model echoed.
    if (outcome.result.ok) {
      expect(outcome.result.value.map((v) => v.candidate_id)).toEqual(
        CASE.candidates.map((candidate) => candidate.id),
      );
    }
    expect(outcome.run.model_id).toBe('v/model');
    expect(outcome.run.input_tokens).toBe(STUB_USAGE.inputTokens);
    expect(outcome.run.cost_usd).toBeGreaterThan(0);
    expect(outcome.run.degraded_reason).toBeNull();
  });

  it('pins the sampling temperature on the call it actually makes', async () => {
    // A veto-only gate against a fixed rule set, under a strict schema, has to
    // be replayable before a verdict can be argued with. Left at the provider's
    // default, twelve identical calls over one garden on 2026-08-22 returned
    // nought, one or two approvals of the same three jobs. The claim is about
    // the request that reaches the adapter, because a constant declared and not
    // passed changes nothing about what the provider is asked.
    const registry = registryOf([{ id: 'v/model' }], everyPurpose(['v/model']));
    const adapter = stubAdapter([{ kind: 'object', value: answerFor('approved') }]);
    await createTaskBatchReviewer({ registry, adapter, now }).review(CASE.candidates, CASE.context);
    expect(adapter.requests).toHaveLength(1);
    expect(adapter.requests[0]?.temperature).toBe(REVIEW_TEMPERATURE);
    expect(REVIEW_TEMPERATURE).toBe(0);
  });

  it('states a failure rather than throwing when no model meets the tier', async () => {
    const registry = registryOf(
      [{ id: 'v/model', capabilities: ['text_generation', 'usage_report'] }],
      everyPurpose(['v/model']),
    );
    const outcome = await createTaskBatchReviewer({
      registry,
      adapter: stubAdapter([]),
      now,
    }).review(CASE.candidates, CASE.context);
    expect(outcome.result.ok).toBe(false);
    if (outcome.result.ok) return;
    expect(outcome.result.error.kind).toBe('no_conforming_model');
    // The pass still leaves a row, because three silent passes in a row is the
    // condition an operator has to be able to see.
    expect(outcome.run.degraded_reason).not.toBeNull();
    expect(outcome.run.model_id).toBeNull();
  });

  it('refuses a well-formed answer about the wrong batch', async () => {
    const registry = registryOf([{ id: 'v/model' }], everyPurpose(['v/model']));
    const adapter = stubAdapter([
      {
        kind: 'object',
        value: { verdicts: [{ candidate_id: '99', verdict: 'approved', reason: 'r' }] },
      },
    ]);
    const outcome = await createTaskBatchReviewer({ registry, adapter, now }).review(
      CASE.candidates,
      CASE.context,
    );
    expect(outcome.result.ok).toBe(false);
    if (outcome.result.ok) return;
    expect(outcome.result.error.kind).toBe('output_rejected');
    // The tokens were still spent, so the row still records them.
    expect(outcome.run.input_tokens).toBe(STUB_USAGE.inputTokens);
  });

  it('turns a transport failure into a stated failure with the model named', async () => {
    const registry = registryOf([{ id: 'v/model' }], everyPurpose(['v/model']));
    const adapter = stubAdapter([{ kind: 'failure', failure: 'call_failed' }]);
    const outcome = await createTaskBatchReviewer({ registry, adapter, now }).review(
      CASE.candidates,
      CASE.context,
    );
    expect(outcome.result.ok).toBe(false);
    if (outcome.result.ok) return;
    expect(outcome.result.error.kind).toBe('call_failed');
    expect(outcome.result.error.model_id).toBe('v/model');
  });
});
