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

/** The job this module is, and the only key its call site names. */
const PURPOSE: AgentPurposeId = 'review.task_batch';

/**
 * How many characters of reason the model may write.
 *
 * The reason is read by an operator and quoted into the engine's own diary
 * voice, so it is a sentence rather than an essay. Bounded because an unbounded
 * free-text field on a per-candidate response is the one place a review pass
 * can quietly become the expensive call.
 */
const MAX_REASON_CHARS = 200;

/**
 * How many output tokens one review batch may spend.
 *
 * Sized from the response rather than guessed: one verdict is an id, an enum
 * and a bounded reason, which is a few dozen tokens, and a day's batch is
 * capped by the volume caps in `@trellis/domain`. The headroom is for a
 * reasoning model, which spends this budget on reasoning before it writes
 * anything at all.
 */
export const REVIEW_MAX_OUTPUT_TOKENS = 8_000;

/**
 * How much sampling variety a veto-only gate is allowed, which is none.
 *
 * This is a classification job against a fixed four-condition rule set, under a
 * strict schema, with a bounded reason. Left at whatever the provider defaults
 * to, twelve identical calls over one garden on 2026-08-22 returned nought, one
 * or two approvals of the same three jobs, which means the same garden gets a
 * different day's work on two identical mornings and a veto cannot be replayed
 * to be argued with. Zero because the answer is meant to be a function of the
 * garden and nothing else.
 */
export const REVIEW_TEMPERATURE = 0;

/** The verdict schema, which is the whole of what the model may say. */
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

/**
 * Refuses a response that is not about the batch that was sent.
 *
 * Three ways a well-formed response can still be wrong, and all three would
 * promote or drop the wrong task: a verdict against an id nobody asked about, a
 * candidate with no verdict at all, and the same candidate judged twice. None
 * of them is expressible in a JSON Schema, which is exactly why the plan puts
 * value checking in the caller and shape checking in the schema.
 *
 * The identifiers here are the ordinals the prompt gave the reviewer, not the
 * candidates' own keys. It used to be the keys, which are a hundred characters
 * each and have to come back exactly: one run in twenty-four on 2026-08-22 came
 * back with a single digit changed inside one, and that degrades a whole pass.
 *
 * @param verdicts - What the model returned.
 * @param candidates - What it was asked about, in the order it was asked.
 * @returns Null when the response covers the batch exactly, or the reason it does not.
 */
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

/**
 * The verdicts with the prompt's ordinals mapped back to the candidates they name.
 *
 * The other half of the ordinal: nothing outside this package ever sees one, so
 * a stored verdict still names the candidate row it judged. Run after
 * `batchMismatch`, which has already refused any ordinal that was not in the
 * batch, so a verdict this drops is one that call would not have let through.
 *
 * @param verdicts - What the model returned, carrying ordinals.
 * @param candidates - What it was asked about, in the order it was asked.
 * @returns The same verdicts, against the candidates' own identifiers.
 */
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

/** How many of each verdict came back, for `agent_runs.verdict_counts`. */
export function verdictCounts(verdicts: readonly ReviewVerdict[]): Record<string, number> {
  const counts: Record<string, number> = { approved: 0, vetoed: 0 };
  for (const verdict of verdicts) counts[verdict.verdict] = (counts[verdict.verdict] ?? 0) + 1;
  return counts;
}

/** What a reviewer needs to run: a registry to route with and an adapter to call through. */
export interface ReviewerDependencies {
  readonly registry: ModelRegistry;
  readonly adapter: ModelAdapter;
  /** Reads the instant a run started and finished. Injected, never read here. */
  readonly now: () => Date;
}

/**
 * The review pass.
 *
 * Never throws for a model-side failure. A provider outage, a capability
 * shortfall and a schema violation all arrive at the caller as a stated failure
 * with an `agent_runs` row beside it, because a run that spent tokens and a run
 * that found no model are both facts the cost model and the operator need.
 *
 * @param dependencies - The registry, the adapter and the clock.
 * @returns A reviewer bound to them.
 */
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
