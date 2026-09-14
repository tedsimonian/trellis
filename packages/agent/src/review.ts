import { ok, type TaskCandidate } from '@trellis/domain';
import { z } from 'zod';

import type { ModelAdapter } from './adapters/gateway.js';
import type { ModelRegistry } from './load.js';
import { beginPass, failedOutcome } from './pass.js';
import {
  REVIEW_VERDICTS,
  type AgentOutcome,
  type AgentPurposeId,
  type ReviewVerdict,
  type TaskBatchReviewer,
} from './ports.js';
import { candidateOrdinal, REVIEW_SYSTEM_PROMPT, reviewPrompt } from './prompt.js';
import { NO_USAGE, runRecord, type CallUsage } from './usage.js';

const PURPOSE: AgentPurposeId = 'review.task_batch';

const MAX_REASON_CHARS = 200;

export const REVIEW_MAX_OUTPUT_TOKENS = 8_000;

/** Left at a provider's own default sampling, identical calls over one garden return different verdicts, so a veto cannot be replayed. */
export const REVIEW_TEMPERATURE = 0;

export const reviewResponseSchema = z.strictObject({
  verdicts: z
    .array(
      z.strictObject({
        candidate_id: z.string().min(1),
        verdict: z.enum(REVIEW_VERDICTS),
        reason: z.string().min(1).max(MAX_REASON_CHARS),
      }),
    )
    .min(1),
});

export function batchMismatch(
  verdicts: readonly ReviewVerdict[],
  candidates: readonly TaskCandidate[],
): string | null {
  const asked = new Set(candidates.map((_candidate, index) => candidateOrdinal(index)));
  const seen = new Set<string>();
  for (const verdict of verdicts) {
    if (!asked.has(verdict.candidate_id)) {
      return `a verdict for ${verdict.candidate_id}, which was not in the batch`;
    }
    if (seen.has(verdict.candidate_id)) return `two verdicts for ${verdict.candidate_id}`;
    seen.add(verdict.candidate_id);
  }
  if (seen.size !== asked.size) {
    return `${String(seen.size)} verdicts for ${String(asked.size)} candidates`;
  }
  return null;
}

export function verdictsAgainstCandidates(
  verdicts: readonly ReviewVerdict[],
  candidates: readonly TaskCandidate[],
): readonly ReviewVerdict[] {
  const byOrdinal = new Map(
    candidates.map((candidate, index) => [candidateOrdinal(index), candidate.id]),
  );
  return verdicts.flatMap((verdict) => {
    const id = byOrdinal.get(verdict.candidate_id);
    return id === undefined ? [] : [{ ...verdict, candidate_id: id }];
  });
}

export function verdictCounts(verdicts: readonly ReviewVerdict[]): Record<string, number> {
  const counts: Record<string, number> = { approved: 0, vetoed: 0 };
  for (const verdict of verdicts) counts[verdict.verdict] = (counts[verdict.verdict] ?? 0) + 1;
  return counts;
}

export interface ReviewerDependencies {
  readonly registry: ModelRegistry;
  readonly adapter: ModelAdapter;
  readonly now: () => Date;
}

export function createTaskBatchReviewer(dependencies: ReviewerDependencies): TaskBatchReviewer {
  return {
    async review(candidates, context): Promise<AgentOutcome<readonly ReviewVerdict[]>> {
      const pass = beginPass<readonly ReviewVerdict[]>(
        dependencies.registry,
        PURPOSE,
        dependencies.now,
      );
      if (!pass.started) return pass.outcome;
      const { startedAt, decision } = pass;

      const answer = await dependencies.adapter.object(
        {
          modelId: decision.model.modelId,
          system: REVIEW_SYSTEM_PROMPT,
          prompt: reviewPrompt(candidates, context),
          maxOutputTokens: REVIEW_MAX_OUTPUT_TOKENS,
          temperature: REVIEW_TEMPERATURE,
        },
        reviewResponseSchema,
      );

      const finish = (
        verdicts: readonly ReviewVerdict[] | null,
        degradedReason: string | null,
        usage: CallUsage,
      ) =>
        runRecord({
          purpose: PURPOSE,
          model: decision.model,
          tier: decision.tier,
          usage,
          verdictCounts: verdicts === null ? null : verdictCounts(verdicts),
          degradedReason,
          startedAt,
          finishedAt: dependencies.now(),
        });

      if (!answer.ok) {
        const { kind, reason } = answer.error;
        return failedOutcome(kind, reason, decision.model.modelId, finish(null, reason, NO_USAGE));
      }

      const verdicts = answer.value.value.verdicts;
      const mismatch = batchMismatch(verdicts, candidates);
      if (mismatch !== null) {
        const reason = `the review returned ${mismatch}`;
        const run = finish(null, reason, answer.value.usage);
        return failedOutcome('output_rejected', reason, decision.model.modelId, run);
      }

      const named = verdictsAgainstCandidates(verdicts, candidates);
      return { result: ok(named), run: finish(named, null, answer.value.usage) };
    },
  };
}
