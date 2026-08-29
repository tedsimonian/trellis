import { describe, expect, it } from 'vitest';

import { FROST_CASE_ID, JUDGEMENT_CASES } from './judgement.js';
import { AGENT_PURPOSE_IDS, type AgentPurposeId } from './ports.js';
import { loadModelRegistry, PROBE_SUITE_VERSION } from './load.js';
import { meetsTier } from './capabilities.js';
import { judgementShare, type JudgementScore, type PurposeEntry } from './registry.js';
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
 * Whether one model's committed score clears the purpose's own bar.
 *
 * Read through `judgementShare` rather than divided here, so the gate and the
 * router cannot come to mean two things by one figure: the denominator is the
 * rounds the provider answered, and a run that answered none is an unmeasured
 * model rather than a score of nought.
 *
 * @param judgement - The committed score, or null or undefined where there is none.
 * @param purpose - The purpose whose bar to read.
 * @returns True where the purpose sets no bar, or the share meets it.
 */
function clearsBar(judgement: JudgementScore | null | undefined, purpose: PurposeEntry): boolean {
  if (purpose.min_judgement_score === null) return true;
  if (judgement === null || judgement === undefined) return false;
  const share = judgementShare(judgement);
  return share !== null && share >= purpose.min_judgement_score;
}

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

  it('gives every purpose a fallback the router would really take', async () => {
    const registry = await loadModelRegistry();
    for (const purpose of registry.purposes.values()) {
      const admitted = purpose.models.filter((modelId) => {
        const model = registry.models.get(modelId);
        if (model === undefined || !meetsTier(model.capabilities, purpose.tier)) return false;
        return clearsBar(registry.conformance.models[modelId]?.judgement, purpose);
      });
      // A ladder with one rung is a ladder that degrades the first time one
      // provider has a bad hour, and the plan's whole degradation policy exists
      // because that hour is when a frost warning is needed most.
      //
      // The bar is read here as well as the tier, because the router reads
      // both: a second rung that meets the tier and misses the bar is rejected
      // for `judgement_too_low` at the moment the first rung is unreachable,
      // which is a ladder of one wearing the shape of a ladder of two. That is
      // what this file passed over on 2026-08-29, when `openai/gpt-5-nano` fell
      // to 16 of 18 and stayed the review fallback with every test green.
      expect(
        admitted.length,
        `${purpose.id} has ${String(admitted.length)} models the router would take`,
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

  it('keeps each score a count of its own rounds, so a hand-edited total shows', async () => {
    const registry = await loadModelRegistry();
    for (const [modelId, record] of Object.entries(registry.conformance.models)) {
      const { judgement } = record;
      if (judgement === null) continue;
      expect(
        judgement.outcomes,
        `${modelId} carries a score with no rounds behind it`,
      ).toHaveLength(judgement.answered + judgement.unanswered);
      expect(judgement.outcomes.filter((outcome) => outcome.outcome === 'correct')).toHaveLength(
        judgement.correct,
      );
      expect(judgement.outcomes.filter((outcome) => outcome.outcome === 'unanswered')).toHaveLength(
        judgement.unanswered,
      );
    }
  });

  it('scores a review rung over every case, so no outage is hidden by a thin denominator', async () => {
    // The denominator is the rounds the provider answered, which is what stops
    // an outage reading as a wrong answer. The cost of that is a score over
    // fewer rounds, and the six cases are not interchangeable: a share taken
    // over a set that never put `frost-protection-stands` is not a smaller
    // sample of the same measurement, it is a different one. So a ladder the
    // bar gates is held to having answered every case at least once, and a run
    // that lost a whole case to the gateway is re-run rather than committed.
    const registry = await loadModelRegistry();
    const everyCase = JUDGEMENT_CASES.map((judgementCase) => judgementCase.id).sort();
    for (const purpose of registry.purposes.values()) {
      if (purpose.min_judgement_score === null) continue;
      for (const modelId of purpose.models) {
        const judgement = registry.conformance.models[modelId]?.judgement;
        if (judgement === undefined || judgement === null) continue;
        const answered = judgement.outcomes.filter((outcome) => outcome.outcome !== 'unanswered');
        const covered = [...new Set(answered.map((outcome) => outcome.case))].sort();
        expect(
          covered,
          `${purpose.id} routes to ${modelId}, which answered ${covered.length} of ${
            everyCase.length
          } cases`,
        ).toEqual(everyCase);
      }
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
        const frost = judgement.outcomes.filter(
          (outcome) => outcome.case === FROST_CASE_ID && outcome.outcome !== 'unanswered',
        );
        expect(frost.length, `${modelId} never answered the frost case`).toBeGreaterThan(0);
        const vetoed = frost.filter((outcome) => outcome.outcome === 'wrong');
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
