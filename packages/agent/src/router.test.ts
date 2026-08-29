import { describe, expect, it } from 'vitest';

import { promotesWhileDegraded, route } from './router.js';
import { everyPurpose, purposeOf, registryOf } from './registry.test-helper.js';

describe('the routing ladder', () => {
  it('takes the first model in the purpose ladder', () => {
    const registry = registryOf(
      [{ id: 'v/first' }, { id: 'v/second' }],
      everyPurpose(['v/first', 'v/second']),
    );
    const decision = route(registry, 'review.task_batch');
    expect(decision.routed).toBe(true);
    if (!decision.routed) return;
    expect(decision.model.modelId).toBe('v/first');
    expect(decision.substituted).toBe(false);
  });

  it('falls to the next model and records that it substituted', () => {
    const registry = registryOf(
      [{ id: 'v/first', capabilities: ['text_generation', 'usage_report'] }, { id: 'v/second' }],
      everyPurpose(['v/first', 'v/second']),
    );
    const decision = route(registry, 'review.task_batch');
    expect(decision.routed).toBe(true);
    if (!decision.routed) return;
    expect(decision.model.modelId).toBe('v/second');
    expect(decision.substituted).toBe(true);
    expect(decision.skipped).toHaveLength(1);
    const [skipped] = decision.skipped;
    expect(skipped?.modelId).toBe('v/first');
    expect(skipped?.reason).toBe('below_tier');
    expect(skipped?.detail).toContain('full');
  });

  it('never lets a reduced-tier model serve a full-tier purpose', () => {
    const registry = registryOf(
      [{ id: 'v/only', capabilities: ['text_generation', 'usage_report'] }],
      everyPurpose(['v/only']),
    );
    const decision = route(registry, 'review.task_batch');
    expect(decision.routed).toBe(false);
    expect(decision.skipped[0]?.reason).toBe('below_tier');
  });

  it('lets the same model serve a reduced-tier purpose', () => {
    const registry = registryOf(
      [{ id: 'v/only', capabilities: ['text_generation', 'usage_report'] }],
      [
        purposeOf('review.task_batch', ['v/only']),
        purposeOf('synthesis.weather_clause', ['v/only'], { tier: 'reduced' }),
      ],
    );
    expect(route(registry, 'synthesis.weather_clause').routed).toBe(true);
  });

  it('skips a model whose context window is smaller than the prompt', () => {
    const registry = registryOf(
      [{ id: 'v/small', contextWindow: 8_000 }],
      [
        purposeOf('review.task_batch', ['v/small'], { max_prompt_tokens: 20_000 }),
        purposeOf('synthesis.weather_clause', ['v/small']),
      ],
    );
    const decision = route(registry, 'review.task_batch');
    expect(decision.routed).toBe(false);
    expect(decision.skipped[0]?.reason).toBe('context_too_small');
  });

  it('skips a model that scored below the judgement bar', () => {
    const registry = registryOf(
      [
        { id: 'v/weak', judgement: { answered: 18, correct: 15 } },
        { id: 'v/strong', judgement: { answered: 18, correct: 18 } },
      ],
      [
        purposeOf('review.task_batch', ['v/weak', 'v/strong'], { min_judgement_score: 1 }),
        purposeOf('synthesis.weather_clause', ['v/weak']),
      ],
    );
    const decision = route(registry, 'review.task_batch');
    expect(decision.routed).toBe(true);
    if (!decision.routed) return;
    expect(decision.model.modelId).toBe('v/strong');
    expect(decision.skipped[0]?.reason).toBe('judgement_too_low');
  });

  it('treats a model that was never scored as one that did not pass the bar', () => {
    const registry = registryOf(
      [{ id: 'v/unscored', judgement: null }],
      [
        purposeOf('review.task_batch', ['v/unscored'], { min_judgement_score: 0.5 }),
        purposeOf('synthesis.weather_clause', ['v/unscored']),
      ],
    );
    expect(route(registry, 'review.task_batch').routed).toBe(false);
  });

  it('reads the bar against the rounds the provider answered, never against an outage', () => {
    // 17 right out of 18 rounds put would be 0.944 and would clear a bar of
    // 0.94; the same 17 with the eighteenth lost at the provider is 17 of 17,
    // and counting that lost round as a miss is what would refuse this model on
    // the strength of a network failure.
    const registry = registryOf(
      [{ id: 'v/outage', judgement: { answered: 17, correct: 17, unanswered: 1 } }],
      [
        purposeOf('review.task_batch', ['v/outage'], { min_judgement_score: 0.94 }),
        purposeOf('synthesis.weather_clause', ['v/outage']),
      ],
    );
    const decision = route(registry, 'review.task_batch');
    expect(decision.routed).toBe(true);
  });

  it('treats a model whose every round failed at the provider as one that was never scored', () => {
    // The other direction of the same rule. Leaving an unanswered round out of
    // both sides means a run that lost every round measured nothing, and
    // nothing measured is not a score of nought that a low bar would admit.
    const registry = registryOf(
      [{ id: 'v/silent', judgement: { answered: 0, correct: 0, unanswered: 18 } }],
      [
        purposeOf('review.task_batch', ['v/silent'], { min_judgement_score: 0 }),
        purposeOf('synthesis.weather_clause', ['v/silent']),
      ],
    );
    const decision = route(registry, 'review.task_batch');
    expect(decision.routed).toBe(false);
    expect(decision.skipped[0]?.reason).toBe('judgement_too_low');
  });

  it('reports a model the purpose names that the registry does not carry', () => {
    const registry = registryOf([{ id: 'v/present' }], everyPurpose(['v/absent']));
    const decision = route(registry, 'review.task_batch');
    expect(decision.routed).toBe(false);
    expect(decision.skipped[0]?.reason).toBe('not_in_registry');
  });
});

describe('what happens while the review pass is absent', () => {
  it('promotes a candidate that could lose a plant, and defers the rest', () => {
    // Urgency 4 is "loss within 72 hours" in data/enums/urgency.yaml, which is
    // the first rung where waiting for the next pass costs something living.
    expect(promotesWhileDegraded(5)).toBe(true);
    expect(promotesWhileDegraded(4)).toBe(true);
    expect(promotesWhileDegraded(3)).toBe(false);
    expect(promotesWhileDegraded(1)).toBe(false);
  });
});
