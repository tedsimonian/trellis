import { err } from '@trellis/domain';

import type { ModelRegistry } from './load.js';
import type { AgentFailureKind, AgentOutcome, AgentPurposeId, AgentRunRecord } from './ports.js';
import { route, type RoutedToModel } from './router.js';
import { degradedRunRecord } from './usage.js';

/**
 * What both jobs do identically around the one call that differs.
 *
 * A pass begins the same way in each: read the clock once, ask the router for a
 * model, and hand back a degradation when the ladder runs out. It ends the same
 * way too, because neither job throws for a model-side failure, so each ends in
 * the same two returns. Writing that twice let the run record and the failure
 * drift apart, which is the one pair that must never disagree, because the
 * caller reads the failure and the operator reads the row.
 */

/** A pass that found a model, carrying the two facts every later step needs. */
export interface StartedPass {
  readonly started: true;
  /** The instant the pass began, read once and reused. */
  readonly startedAt: Date;
  readonly decision: RoutedToModel;
}

/** A pass that never reached a model, carrying the outcome to return instead. */
export interface UnstartedPass<TValue> {
  readonly started: false;
  readonly outcome: AgentOutcome<TValue>;
}

/**
 * Begins a pass: reads the clock, routes, and degrades where the ladder ran out.
 *
 * @param registry - The joined registry.
 * @param purpose - The job being run.
 * @param now - The clock, injected, because nothing in this product reads it directly.
 * @returns The model to call, or the outcome to return in its place.
 */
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

/**
 * The outcome for a pass that never reached a model.
 *
 * `model_id` is null and not a guess: no model was chosen, so naming one on the
 * failure would put a model in the operator's report that was never called.
 *
 * @param purpose - The job that could not be routed.
 * @param reason - What the router said, which is the ladder it walked.
 * @param startedAt - When the pass began.
 * @param finishedAt - When it gave up.
 * @returns The outcome, with the row that records the degradation.
 */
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

/**
 * The outcome for a pass that reached a model and did not get what it needed.
 *
 * Covers both halves of that: a call that did not come back, and an answer the
 * job refused. They are one function because they are one shape, and telling
 * them apart is what `kind` is for.
 *
 * @param kind - Which of the two it was.
 * @param reason - What happened, in one line, for the operator.
 * @param modelId - The model that was called.
 * @param run - The row for this call, already carrying whatever usage arrived.
 * @returns The outcome.
 */
export function failedOutcome<TValue>(
  kind: AgentFailureKind,
  reason: string,
  modelId: string,
  run: AgentRunRecord,
): AgentOutcome<TValue> {
  return { result: err({ kind, reason, model_id: modelId }), run };
}
