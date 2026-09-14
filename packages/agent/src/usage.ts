import type { CapabilityTier } from '@trellis/domain';

import type { AgentPurposeId, AgentRunRecord, PriceSnapshot } from './ports.js';
import type { ModelDescriptor } from './registry.js';

const TOKENS_PER_PRICE_UNIT = 1_000_000;

export interface CallUsage {
  readonly inputTokens: number | undefined;
  readonly outputTokens: number | undefined;
  readonly cacheReadTokens: number | undefined;
}

export const NO_USAGE: CallUsage = {
  inputTokens: undefined,
  outputTokens: undefined,
  cacheReadTokens: undefined,
};

/** A model that publishes no cached-read price bills cached input at its ordinary input rate. */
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

export interface CompletedCall {
  readonly purpose: AgentPurposeId;
  readonly model: ModelDescriptor;
  readonly tier: CapabilityTier;
  readonly usage: CallUsage;
  readonly verdictCounts: Readonly<Record<string, number>> | null;
  readonly degradedReason: string | null;
  readonly startedAt: Date;
  readonly finishedAt: Date;
}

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
