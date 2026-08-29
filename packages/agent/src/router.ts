import type { CapabilityTier, Urgency } from '@trellis/domain';

import { meetsTier } from './capabilities.js';
import type { ModelRegistry } from './load.js';
import { judgementShare, type ModelDescriptor, type PurposeEntry } from './registry.js';
import { DEGRADED_PROMOTION_URGENCY, type AgentPurposeId } from './ports.js';

/** Why a model in a purpose's ladder was passed over. */
export type SkipReason =
  /** The registry has no entry for the id the purpose names. */
  | 'not_in_registry'
  /** The probe run did not admit it to the tier this purpose needs. */
  | 'below_tier'
  /** Its context window is smaller than the widest prompt this purpose assembles. */
  | 'context_too_small'
  /** It scored below the bar this purpose sets on the judgement cases. */
  | 'judgement_too_low';

/** One rung of the ladder that did not take the call, and why. */
export interface SkippedModel {
  readonly modelId: string;
  readonly reason: SkipReason;
  readonly detail: string;
}

/** A model was found. */
export interface RoutedToModel {
  readonly routed: true;
  readonly model: ModelDescriptor;
  readonly tier: CapabilityTier;
  /**
   * True when the first choice was not available.
   *
   * Recorded on the run rather than logged, because a substitution that nobody
   * counts is a quiet change of behaviour.
   */
  readonly substituted: boolean;
  readonly skipped: readonly SkippedModel[];
}

/** No model was found, so the caller degrades. */
export interface RoutedToDegradation {
  readonly routed: false;
  readonly reason: string;
  readonly skipped: readonly SkippedModel[];
}

export type RoutingDecision = RoutedToModel | RoutedToDegradation;

/**
 * Whether one model can serve one purpose, and why not when it cannot.
 *
 * @param model - The joined descriptor, or nothing when the registry has no entry.
 * @param purpose - The job being routed.
 * @param modelId - The id the purpose named, for the message.
 * @returns Null when the model may serve, or the reason it may not.
 */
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

/**
 * The judgement half of the same question, split out so neither function
 * carries more branches than it has to.
 *
 * A purpose that sets no bar accepts any admitted model; one that sets a bar
 * and finds no score treats the absence as a failure, because an unmeasured
 * model is not a model that passed.
 *
 * The share is over the rounds the provider answered, so a run that lost a
 * round to an outage neither helps nor hurts the model it was measuring. A run
 * that lost every round leaves nothing measured at all, and that is the same
 * absence as never having been scored rather than a score of nought.
 */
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

/**
 * Walks a purpose's model ladder and returns the first model that may serve it.
 *
 * The ladder is the whole of plan section 8.5 and it never ends in "run it
 * anyway and hope". A reduced-tier model is never allowed to stand in for a
 * full-tier purpose, so when the ladder runs out the answer is a degradation
 * rather than a weaker model with a firmer instruction.
 *
 * @param registry - The joined registry.
 * @param purposeId - The job being routed.
 * @returns The model to call, or the degradation to record.
 * @throws {Error} When the purpose is not in the registry at all, which is a
 *   programming error rather than a runtime condition.
 */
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
    // `rejection` returns null only when the model is present, so this is the
    // same descriptor it just judged.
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

/**
 * What the pipeline does with a candidate when the review pass could not run.
 *
 * Because the reviewer is advisory and veto-only, its absence is identical to
 * it approving everything. That is a known, bounded state and it is materially
 * safer than a guessed verdict, so the only question left is whether waiting a
 * day costs the gardener a plant.
 *
 * @param urgency - The candidate's urgency.
 * @returns Whether it promotes on the validator's verdict alone.
 */
export function promotesWhileDegraded(urgency: Urgency): boolean {
  return urgency >= DEGRADED_PROMOTION_URGENCY;
}
