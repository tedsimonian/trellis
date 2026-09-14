import {
  promotesWhileDegraded,
  type AgentRunRecord,
  type ReviewContext,
  type ReviewVerdict,
  type TaskBatchReviewer,
} from '@trellis/agent';
import type { JudgedCandidate, TaskCandidate } from '@trellis/domain';

const DEGRADED_DEFERRAL = 'no conforming model was reachable, so this waits for the next pass';

const DEGRADED_PROMOTION =
  'no conforming model was reachable, and this is urgent enough to promote on the validator alone';

export interface ReviewOutcome {
  readonly judged: readonly JudgedCandidate[];
  readonly run: AgentRunRecord | null;
  readonly degradedReason: string | null;
}

function degradedJudgement(candidate: TaskCandidate): JudgedCandidate {
  return promotesWhileDegraded(candidate.urgency)
    ? { candidate, status: 'approved', reason: DEGRADED_PROMOTION }
    : { candidate, status: 'validated', reason: DEGRADED_DEFERRAL };
}

function judgementFrom(
  candidate: TaskCandidate,
  verdicts: ReadonlyMap<string, ReviewVerdict>,
): JudgedCandidate {
  const verdict = verdicts.get(candidate.id);
  if (verdict === undefined) {
    return {
      candidate,
      status: 'validated',
      reason: 'the review returned no verdict for this job',
    };
  }
  return { candidate, status: verdict.verdict, reason: verdict.reason };
}

export async function reviewCandidates(
  reviewer: TaskBatchReviewer,
  validated: readonly TaskCandidate[],
  context: ReviewContext,
): Promise<ReviewOutcome> {
  if (validated.length === 0) return { judged: [], run: null, degradedReason: null };

  const outcome = await reviewer.review(validated, context);
  if (!outcome.result.ok) {
    return {
      judged: validated.map(degradedJudgement),
      run: outcome.run,
      degradedReason: outcome.result.error.reason,
    };
  }
  const verdicts = new Map(outcome.result.value.map((verdict) => [verdict.candidate_id, verdict]));
  return {
    judged: validated.map((candidate) => judgementFrom(candidate, verdicts)),
    run: outcome.run,
    degradedReason: null,
  };
}
