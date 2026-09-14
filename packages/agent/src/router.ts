import type { CapabilityTier, Urgency } from '@trellis/domain';

import { meetsTier } from './capabilities.js';
import type { ModelRegistry } from './load.js';
import { judgementShare, type ModelDescriptor, type PurposeEntry } from './registry.js';
import { DEGRADED_PROMOTION_URGENCY, type AgentPurposeId } from './ports.js';

export type SkipReason =
  'not_in_registry' | 'below_tier' | 'context_too_small' | 'judgement_too_low';

export interface SkippedModel {
  readonly modelId: string;
  readonly reason: SkipReason;
  readonly detail: string;
}

export interface RoutedToModel {
  readonly routed: true;
  readonly model: ModelDescriptor;
  readonly tier: CapabilityTier;
  readonly substituted: boolean;
  readonly skipped: readonly SkippedModel[];
}

export interface RoutedToDegradation {
  readonly routed: false;
  readonly reason: string;
  readonly skipped: readonly SkippedModel[];
}

export type RoutingDecision = RoutedToModel | RoutedToDegradation;

function rejection(
  model: ModelDescriptor | undefined,
  purpose: PurposeEntry,
  modelId: string,
): SkippedModel | null {
  if (model === undefined) {
    return { modelId, reason: 'not_in_registry', detail: 'no entry in data/models' };
  }
  if (!meetsTier(model.capabilities, purpose.tier)) {
    return {
      modelId,
      reason: 'below_tier',
      detail: `probes did not admit it to the ${purpose.tier} tier`,
    };
  }
  if (model.contextWindowTokens < purpose.max_prompt_tokens) {
    return {
      modelId,
      reason: 'context_too_small',
      detail: `${String(model.contextWindowTokens)} tokens against a prompt of up to ${String(purpose.max_prompt_tokens)}`,
    };
  }
  return judgementRejection(model, purpose, modelId);
}

function judgementRejection(
  model: ModelDescriptor,
  purpose: PurposeEntry,
  modelId: string,
): SkippedModel | null {
  const bar = purpose.min_judgement_score;
  if (bar === null) return null;
  const score = model.judgement;
  if (score === null) {
    return { modelId, reason: 'judgement_too_low', detail: 'never scored on the judgement cases' };
  }
  const share = judgementShare(score);
  if (share === null) {
    return {
      modelId,
      reason: 'judgement_too_low',
      detail: `every one of ${String(score.unanswered)} judgement rounds failed at the provider`,
    };
  }
  if (share >= bar) return null;
  return {
    modelId,
    reason: 'judgement_too_low',
    detail: `${String(score.correct)} of ${String(score.answered)} answered against a bar of ${bar.toFixed(2)}`,
  };
}

export function route(registry: ModelRegistry, purposeId: AgentPurposeId): RoutingDecision {
  const purpose = registry.purposes.get(purposeId);
  if (purpose === undefined) {
    throw new Error(`Purpose ${purposeId} is not declared in data/models/purposes.yaml.`);
  }

  const skipped: SkippedModel[] = [];
  for (const modelId of purpose.models) {
    const model = registry.models.get(modelId);
    const skip = rejection(model, purpose, modelId);
    if (skip !== null) {
      skipped.push(skip);
      continue;
    }
    return {
      routed: true,
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- narrowed by `rejection` above, which answers `not_in_registry` for an absent model.
      model: model!,
      tier: purpose.tier,
      substituted: skipped.length > 0,
      skipped,
    };
  }

  return {
    routed: false,
    reason: `no model in the ladder meets the ${purpose.tier} tier for ${purposeId}`,
    skipped,
  };
}

export function promotesWhileDegraded(urgency: Urgency): boolean {
  return urgency >= DEGRADED_PROMOTION_URGENCY;
}
