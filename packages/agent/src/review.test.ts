import { describe, expect, it } from 'vitest';

import { JUDGEMENT_CASES, type JudgementCase } from './judgement.js';
import {
  batchMismatch,
  createTaskBatchReviewer,
  reviewResponseSchema,
  verdictCounts,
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

/** A well-formed answer to `CASE`, as a model would return it. */
function answerFor(verdict: 'approved' | 'vetoed'): { verdicts: unknown[] } {
  return {
    verdicts: CASE.candidates.map((candidate) => ({
      candidate_id: candidate.id,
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
    const verdicts = CASE.candidates.map((c) => ({
      candidate_id: c.id,
      verdict: 'approved' as const,
      reason: 'r',
    }));
    verdicts.push({ candidate_id: 'c-invented', verdict: 'approved', reason: 'r' });
    expect(batchMismatch(verdicts, CASE.candidates)).toContain('c-invented');
  });

  it('refuses a batch with a candidate left unjudged', () => {
    const verdicts = [
      { candidate_id: CASE.candidates[0]?.id ?? '', verdict: 'approved' as const, reason: 'r' },
    ];
    expect(batchMismatch(verdicts, CASE.candidates)).toContain('verdicts for');
  });

  it('refuses the same candidate judged twice', () => {
    const first = CASE.candidates[0]?.id ?? '';
    const verdicts = [
      { candidate_id: first, verdict: 'approved' as const, reason: 'r' },
      { candidate_id: first, verdict: 'vetoed' as const, reason: 'r' },
    ];
    expect(batchMismatch(verdicts, CASE.candidates)).toContain('two verdicts');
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
    expect(outcome.run.model_id).toBe('v/model');
    expect(outcome.run.input_tokens).toBe(STUB_USAGE.inputTokens);
    expect(outcome.run.cost_usd).toBeGreaterThan(0);
    expect(outcome.run.degraded_reason).toBeNull();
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
        value: { verdicts: [{ candidate_id: 'c-invented', verdict: 'approved', reason: 'r' }] },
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
