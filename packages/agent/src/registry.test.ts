import { describe, expect, it } from 'vitest';

import { FROST_CASE_ID } from './judgement.js';
import { AGENT_PURPOSE_IDS, type AgentPurposeId } from './ports.js';
import { loadModelRegistry, PROBE_SUITE_VERSION } from './load.js';
import { meetsTier } from './capabilities.js';
import { REVIEW_MAX_OUTPUT_TOKENS } from './review.js';
import { route } from './router.js';
import { CLAUSE_MAX_OUTPUT_TOKENS } from './weather-clause.js';

/**
 * What each job asks a model to emit, taken from the job's own module.
 *
 * Read rather than restated, because a second copy of the figure would let the
 * gate agree with itself while disagreeing with the call.
 */
const OUTPUT_BUDGET_BY_PURPOSE: Readonly<Record<AgentPurposeId, number>> = {
  'review.task_batch': REVIEW_MAX_OUTPUT_TOKENS,
  'synthesis.weather_clause': CLAUSE_MAX_OUTPUT_TOKENS,
};

/**
 * The offline gate over `data/models`.
 *
 * `pnpm models:pull` and `pnpm agent:probe` both need the gateway credential
 * and both cost money, so neither belongs in continuous integration, which is
 * deliberately a workflow that needs no service and no secret. This is what
 * runs there instead: it reads the committed registry and refuses a purpose
 * routed to a model the probes never admitted, which is the failure that would
 * otherwise appear at the first scheduled pass rather than on the pull request.
 */
describe('the committed model registry', () => {
  it('joins the curated entries to the catalogue and the probe run', async () => {
    const registry = await loadModelRegistry();
    expect(registry.models.size).toBeGreaterThan(0);
    expect(registry.conformance.suite_version).toBe(PROBE_SUITE_VERSION);
  });

  it('declares every purpose the layer performs, and no purpose the layer does not', async () => {
    const registry = await loadModelRegistry();
    expect([...registry.purposes.keys()].sort()).toEqual([...AGENT_PURPOSE_IDS].sort());
  });

  it('routes every purpose to a model, so no pass starts out degraded', async () => {
    const registry = await loadModelRegistry();
    for (const purposeId of AGENT_PURPOSE_IDS) {
      const decision = route(registry, purposeId);
      expect(decision.routed, `${purposeId}: ${decision.routed ? '' : decision.reason}`).toBe(true);
    }
  });

  it('names only models the probe run measured, in every ladder', async () => {
    const registry = await loadModelRegistry();
    for (const purpose of registry.purposes.values()) {
      for (const modelId of purpose.models) {
        const record = registry.conformance.models[modelId];
        expect(
          record,
          `${purpose.id} names ${modelId}, which the probe run never measured`,
        ).toBeDefined();
      }
    }
  });

  it('gives every purpose a fallback that meets the tier on its own', async () => {
    const registry = await loadModelRegistry();
    for (const purpose of registry.purposes.values()) {
      const admitted = purpose.models.filter((modelId) => {
        const model = registry.models.get(modelId);
        return model !== undefined && meetsTier(model.capabilities, purpose.tier);
      });
      // A ladder with one rung is a ladder that degrades the first time one
      // provider has a bad hour, and the plan's whole degradation policy exists
      // because that hour is when a frost warning is needed most.
      expect(
        admitted.length,
        `${purpose.id} has ${String(admitted.length)} conformant models`,
      ).toBeGreaterThan(1);
    }
  });

  it('fits every ladder inside its own context window', async () => {
    const registry = await loadModelRegistry();
    for (const purpose of registry.purposes.values()) {
      for (const modelId of purpose.models) {
        const model = registry.models.get(modelId);
        if (model === undefined) continue;
        expect(model.contextWindowTokens, `${modelId} for ${purpose.id}`).toBeGreaterThanOrEqual(
          purpose.max_prompt_tokens,
        );
      }
    }
  });

  it('lets every ladder emit what its own job asks for', async () => {
    const registry = await loadModelRegistry();
    for (const purpose of registry.purposes.values()) {
      const budget = OUTPUT_BUDGET_BY_PURPOSE[purpose.id];
      for (const modelId of purpose.models) {
        const model = registry.models.get(modelId);
        if (model === undefined) continue;
        expect(model.maxOutputTokens, `${modelId} for ${purpose.id}`).toBeGreaterThanOrEqual(
          budget,
        );
      }
    }
  });

  it('carries a price for every model it might call, because a cost is never estimated', async () => {
    const registry = await loadModelRegistry();
    for (const model of registry.models.values()) {
      expect(model.price.input_usd_per_mtok).toBeGreaterThanOrEqual(0);
      expect(model.price.output_usd_per_mtok).toBeGreaterThanOrEqual(0);
    }
  });

  it('keeps each score a count of its own cases, so a hand-edited total shows', async () => {
    const registry = await loadModelRegistry();
    for (const [modelId, record] of Object.entries(registry.conformance.models)) {
      const { judgement } = record;
      if (judgement === null) continue;
      expect(judgement.outcomes, `${modelId} carries a score with no cases behind it`).toHaveLength(
        judgement.cases,
      );
      expect(judgement.outcomes.filter((outcome) => outcome.correct)).toHaveLength(
        judgement.correct,
      );
    }
  });

  it('routes the review pass only to models that never vetoed the frost case', async () => {
    // The ladder's own justification, read off the record instead of trusted.
    // The reviewer is advisory and veto-only, so its worst failure is not a bad
    // sentence but a silently deleted frost warning, and a model that vetoes
    // that case once has shown it will. Prose said this beside the bar for a
    // fortnight while nothing could check it.
    const registry = await loadModelRegistry();
    for (const purpose of registry.purposes.values()) {
      if (purpose.min_judgement_score === null) continue;
      for (const modelId of purpose.models) {
        const judgement = registry.conformance.models[modelId]?.judgement;
        if (judgement === undefined || judgement === null) continue;
        const frost = judgement.outcomes.filter((outcome) => outcome.case === FROST_CASE_ID);
        expect(frost.length, `${modelId} was never put the frost case`).toBeGreaterThan(0);
        const vetoed = frost.filter((outcome) => !outcome.correct);
        expect(
          vetoed,
          `${purpose.id} routes to ${modelId}, which got the frost case wrong: ${vetoed
            .map((outcome) => `round ${String(outcome.round)} ${outcome.detail ?? ''}`)
            .join('; ')}`,
        ).toHaveLength(0);
      }
    }
  });

  it('proves every registered model answered a real request at least once', async () => {
    const registry = await loadModelRegistry();
    for (const [modelId, record] of Object.entries(registry.conformance.models)) {
      const detail = record.probes.find((probe) => probe.capability === 'text_generation');
      expect(detail, `${modelId} has no text probe on record`).toBeDefined();
    }
  });
});
