import type {
  AgentOutcome,
  AgentRunRecord,
  ReviewContext,
  ReviewVerdict,
  TaskBatchReviewer,
} from '@trellis/agent';
import type { TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { candidate, SPACE_ID } from './fixtures.test-helper.js';
import { reviewCandidates } from './review.js';

/**
 * The review pass, which may veto and may never promote, and which degrades
 * into a stated policy rather than into a failed pass.
 */

const AT = new Date('2027-04-16T10:00:00Z');

/**
 * `AT` as this garden's own calendar day.
 *
 * Derived, not read off the instant: `calendarDayIn('America/Chicago', AT)` is
 * `2027-04-16`, because Minneapolis is UTC-5 in April and ten in the morning
 * UTC is five in the morning there. Written as a literal because the agent
 * package names no timezone and must not learn one to run its own tests.
 */
const TODAY = '2027-04-16';

const CONTEXT: ReviewContext = {
  garden_space_id: SPACE_ID,
  today: TODAY,
  garden_summary: 'One raised bed in Minneapolis.',
  forecast_summary: 'Four dry days.',
  diary: [],
  recent_tasks: [],
};

/** The run row a stub reports, which the pass appends whichever way the call went. */
function run(degradedReason: string | null): AgentRunRecord {
  return {
    purpose: 'review.task_batch',
    provider_id: null,
    model_id: null,
    capability_tier: null,
    key_owner: 'platform',
    input_tokens: null,
    cache_read_tokens: null,
    output_tokens: null,
    cost_usd: null,
    price_snapshot: null,
    verdict_counts: null,
    degraded_reason: degradedReason,
    started_at: AT,
    finished_at: AT,
  };
}

/** A reviewer that answers with whatever it was built holding. */
function reviewerAnswering(verdicts: readonly ReviewVerdict[]): TaskBatchReviewer {
  return {
    review: (): Promise<AgentOutcome<readonly ReviewVerdict[]>> =>
      Promise.resolve({ result: { ok: true, value: verdicts }, run: run(null) }),
  };
}

/** A reviewer standing in for a gateway nothing can reach. */
const UNREACHABLE: TaskBatchReviewer = {
  review: (): Promise<AgentOutcome<readonly ReviewVerdict[]>> =>
    Promise.resolve({
      result: {
        ok: false,
        error: {
          kind: 'call_failed',
          reason: 'the gateway did not answer',
          model_id: null,
        },
      },
      run: run('the gateway did not answer'),
    }),
};

/** One candidate at each end of the urgency ladder. */
const URGENT: TaskCandidate = candidate({ id: 'urgent', urgency: 4 });
const ORDINARY: TaskCandidate = candidate({ id: 'ordinary', urgency: 2 });

describe('reviewCandidates', () => {
  it('calls nothing when the validator passed nothing', async () => {
    const outcome = await reviewCandidates(UNREACHABLE, [], CONTEXT);
    expect(outcome).toEqual({ judged: [], run: null, degradedReason: null });
  });

  it('carries a verdict through onto the candidate it judges', async () => {
    const reviewer = reviewerAnswering([
      { candidate_id: 'urgent', verdict: 'approved', reason: 'the frost is real' },
      { candidate_id: 'ordinary', verdict: 'vetoed', reason: 'this was asked yesterday' },
    ]);
    const outcome = await reviewCandidates(reviewer, [URGENT, ORDINARY], CONTEXT);
    expect(outcome.judged.map((judged) => judged.status)).toEqual(['approved', 'vetoed']);
    expect(outcome.judged[1]?.reason).toBe('this was asked yesterday');
    expect(outcome.degradedReason).toBeNull();
  });

  it('defers a candidate the review returned no verdict for', async () => {
    const outcome = await reviewCandidates(reviewerAnswering([]), [ORDINARY], CONTEXT);
    expect(outcome.judged[0]?.status).toBe('validated');
  });

  it('promotes the urgent and defers the rest when no model is reachable', async () => {
    const outcome = await reviewCandidates(UNREACHABLE, [URGENT, ORDINARY], CONTEXT);
    expect(outcome.judged.map((judged) => judged.status)).toEqual(['approved', 'validated']);
    expect(outcome.degradedReason).toBe('the gateway did not answer');
  });

  it('records the run whichever way the call went', async () => {
    const reachable = await reviewCandidates(reviewerAnswering([]), [ORDINARY], CONTEXT);
    const degraded = await reviewCandidates(UNREACHABLE, [ORDINARY], CONTEXT);
    expect(reachable.run?.purpose).toBe('review.task_batch');
    expect(degraded.run?.degraded_reason).toBe('the gateway did not answer');
  });
});
