import {
  promotesWhileDegraded,
  type AgentRunRecord,
  type ReviewContext,
  type ReviewVerdict,
  type TaskBatchReviewer,
} from '@trellis/agent';
import type { JudgedCandidate, TaskCandidate } from '@trellis/domain';

/**
 * The agent review pass: advisory, veto-only, and safe to lose.
 *
 * Section 5.8. It may reject a candidate the deterministic validator passed. It
 * may not approve one the validator rejected, add one, or change a figure in
 * one, and none of that is asked of the prompt: promotion reads `approved` rows
 * and nothing else, so the strongest thing a wrong verdict can do is drop a job.
 *
 * When no conforming model is reachable the pass degrades rather than failing.
 * Because the reviewer is veto-only, its absence is identical to it approving
 * everything, which is a known state rather than a guess, so the only question
 * left is whether waiting a day costs a plant. `promotesWhileDegraded` is where
 * that answer lives: urgency 4 is "loss within 72 hours" and promotes on the
 * validator's verdict alone, and everything below it waits for the next pass.
 */

/** What the reviewer says about a candidate it never saw. */
const DEGRADED_DEFERRAL = 'no conforming model was reachable, so this waits for the next pass';

/** What the reviewer says about a candidate too urgent to wait. */
const DEGRADED_PROMOTION =
  'no conforming model was reachable, and this is urgent enough to promote on the validator alone';

/** What the reviewer said, and what the pass will do about it. */
export interface ReviewOutcome {
  /** One judgement per validated candidate, in the order they were sent. */
  readonly judged: readonly JudgedCandidate[];
  /** The row to append to `agent_runs`, or null where no call was made at all. */
  readonly run: AgentRunRecord | null;
  /** Why the pass ran without a review, or null where it did not. */
  readonly degradedReason: string | null;
}

/** The judgement a candidate gets when the reviewer could not be asked. */
function degradedJudgement(candidate: TaskCandidate): JudgedCandidate {
  return promotesWhileDegraded(candidate.urgency)
    ? { candidate, status: 'approved', reason: DEGRADED_PROMOTION }
    : { candidate, status: 'validated', reason: DEGRADED_DEFERRAL };
}

/**
 * The judgement a candidate gets from a verdict.
 *
 * A candidate with no verdict against it is deferred rather than promoted. The
 * layer refuses a response that is not about the batch it sent, so this cannot
 * happen through a mismatched answer; it is here because a silent promotion
 * would be the one way an unreviewed job could look reviewed.
 */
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

/**
 * Runs the review pass over the candidates the validator passed.
 *
 * Never throws for a model-side failure: the layer resolves a provider outage, a
 * capability shortfall and a schema violation alike into a stated failure, and
 * this turns that into the degradation policy rather than into a failed pass.
 *
 * @param reviewer - The port, which names a purpose and never a model.
 * @param validated - The candidates that passed the blocking validator.
 * @param context - What the reviewer is allowed to see.
 * @returns One judgement per candidate, the run record, and the degradation if any.
 */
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
