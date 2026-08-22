import type { CapabilityTier } from '@trellis/domain';

import type { AgentPurposeId, AgentRunRecord, PriceSnapshot } from './ports.js';
import type { ModelDescriptor } from './registry.js';

/** How many tokens a catalogue price is quoted per. */
const TOKENS_PER_PRICE_UNIT = 1_000_000;

/** What the provider said a call spent, in the shape the AI SDK reports it. */
export interface CallUsage {
  readonly inputTokens: number | undefined;
  readonly outputTokens: number | undefined;
  readonly cacheReadTokens: number | undefined;
}

/**
 * What a call that never reached a provider spent, which is nothing anybody
 * told us about.
 *
 * Stated rather than left as an empty object, because the difference between
 * "zero tokens" and "no report" is the difference between a fact and a guess,
 * and `costUsd` answers null for the second on purpose.
 */
export const NO_USAGE: CallUsage = {
  inputTokens: undefined,
  outputTokens: undefined,
  cacheReadTokens: undefined,
};

/**
 * What one call cost, from the provider's own token counts and the price the
 * catalogue carried at the time.
 *
 * Cached input is billed at its own rate where the model publishes one, and at
 * the ordinary input rate where it does not, because a model with no separate
 * cached price has no separate cached price. Nothing here estimates a token
 * count: a usage block the provider did not send produces no cost rather than a
 * guessed one, which is the same rule the crop records follow about a figure no
 * source states.
 *
 * @param usage - What the provider reported.
 * @param price - The per-million prices at the moment of the call.
 * @returns The cost in dollars, or null where the provider reported nothing.
 */
export function costUsd(usage: CallUsage, price: PriceSnapshot): number | null {
  const input = usage.inputTokens;
  const output = usage.outputTokens;
  if (input === undefined && output === undefined) return null;

  const cached = usage.cacheReadTokens ?? 0;
  const uncached = Math.max((input ?? 0) - cached, 0);
  const cachedRate = price.cache_read_usd_per_mtok ?? price.input_usd_per_mtok;
  const dollars =
    (uncached * price.input_usd_per_mtok +
      cached * cachedRate +
      (output ?? 0) * price.output_usd_per_mtok) /
    TOKENS_PER_PRICE_UNIT;
  return dollars;
}

/** Everything a completed call knows about itself, before it becomes a row. */
export interface CompletedCall {
  readonly purpose: AgentPurposeId;
  readonly model: ModelDescriptor;
  readonly tier: CapabilityTier;
  readonly usage: CallUsage;
  readonly verdictCounts: Readonly<Record<string, number>> | null;
  /** Set when the call did not produce an answer, saying why. */
  readonly degradedReason: string | null;
  readonly startedAt: Date;
  readonly finishedAt: Date;
}

/**
 * Builds the `agent_runs` row for a call that reached a model.
 *
 * The price is snapshotted rather than referenced, because a historical cost
 * recomputed at today's price is simply wrong. That is the same principle as
 * pinning a crop version on a task: record what was true at the time, because
 * the past does not get to change.
 *
 * @param call - The completed call.
 * @returns The append-only row.
 */
export function runRecord(call: CompletedCall): AgentRunRecord {
  return {
    purpose: call.purpose,
    provider_id: call.model.providerId,
    model_id: call.model.modelId,
    capability_tier: call.tier,
    key_owner: call.model.keyOwner,
    input_tokens: call.usage.inputTokens ?? null,
    cache_read_tokens: call.usage.cacheReadTokens ?? null,
    output_tokens: call.usage.outputTokens ?? null,
    cost_usd: costUsd(call.usage, call.model.price),
    price_snapshot: call.model.price,
    verdict_counts: call.verdictCounts,
    degraded_reason: call.degradedReason,
    started_at: call.startedAt,
    finished_at: call.finishedAt,
  };
}

/**
 * Builds the row for a pass that never reached a model at all.
 *
 * A degradation is still a run: a product that quietly stops reviewing its own
 * task volume has quietly stopped doing the one thing nothing else in the
 * category does, and "no conforming model was reachable for three consecutive
 * passes" is only a condition anybody can see if every one of those passes left
 * a row behind.
 *
 * @param purpose - The job that could not run.
 * @param reason - Why no model was reachable.
 * @param startedAt - When the pass began.
 * @param finishedAt - When it gave up.
 * @returns The append-only row, with no model and no cost on it.
 */
export function degradedRunRecord(
  purpose: AgentPurposeId,
  reason: string,
  startedAt: Date,
  finishedAt: Date,
): AgentRunRecord {
  return {
    purpose,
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
    degraded_reason: reason,
    started_at: startedAt,
    finished_at: finishedAt,
  };
}
