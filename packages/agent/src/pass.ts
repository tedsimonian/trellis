import { err } from '@trellis/domain';

import type { ModelRegistry } from './load.js';
import type { AgentFailureKind, AgentOutcome, AgentPurposeId, AgentRunRecord } from './ports.js';
import { route, type RoutedToModel } from './router.js';
import { degradedRunRecord } from './usage.js';

export interface StartedPass {
  readonly started: true;
  readonly startedAt: Date;
  readonly decision: RoutedToModel;
}

export interface UnstartedPass<TValue> {
  readonly started: false;
  readonly outcome: AgentOutcome<TValue>;
}

export function beginPass<TValue>(
  registry: ModelRegistry,
  purpose: AgentPurposeId,
  now: () => Date,
): StartedPass | UnstartedPass<TValue> {
  const startedAt = now();
  const decision = route(registry, purpose);
  if (decision.routed) return { started: true, startedAt, decision };
  return { started: false, outcome: degradedOutcome(purpose, decision.reason, startedAt, now()) };
}

export function degradedOutcome<TValue>(
  purpose: AgentPurposeId,
  reason: string,
  startedAt: Date,
  finishedAt: Date,
): AgentOutcome<TValue> {
  return {
    result: err({ kind: 'no_conforming_model', reason, model_id: null }),
    run: degradedRunRecord(purpose, reason, startedAt, finishedAt),
  };
}

export function failedOutcome<TValue>(
  kind: AgentFailureKind,
  reason: string,
  modelId: string,
  run: AgentRunRecord,
): AgentOutcome<TValue> {
  return { result: err({ kind, reason, model_id: modelId }), run };
}
