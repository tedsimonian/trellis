import { describe, expect, it } from 'vitest';

import type { PriceSnapshot } from './ports.js';
import { costUsd, degradedRunRecord, NO_USAGE, runRecord } from './usage.js';
import { registryOf } from './registry.test-helper.js';

/** Claude Sonnet 5's catalogue price on 2026-08-13, which is the worked example below. */
const SONNET_5: PriceSnapshot = {
  input_usd_per_mtok: 2,
  output_usd_per_mtok: 10,
  cache_read_usd_per_mtok: 0.2,
};

describe('what a call cost', () => {
  it('bills input and output at their own rates', () => {
    // 1,000,000 in at $2 and 100,000 out at $10 is $2 plus $1.
    expect(
      costUsd({ inputTokens: 1_000_000, outputTokens: 100_000, cacheReadTokens: 0 }, SONNET_5),
    ).toBeCloseTo(3, 10);
  });

  it('bills the cached share of the input at the cached rate', () => {
    // 900,000 fresh at $2 and 100,000 cached at $0.20 is $1.80 plus $0.02.
    const cost = costUsd(
      { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 100_000 },
      SONNET_5,
    );
    expect(cost).toBeCloseTo(1.82, 10);
  });

  it('bills a cached read at the ordinary rate where the model publishes no cached price', () => {
    const noCachePrice: PriceSnapshot = { ...SONNET_5, cache_read_usd_per_mtok: null };
    const cost = costUsd(
      { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 100_000 },
      noCachePrice,
    );
    expect(cost).toBeCloseTo(2, 10);
  });

  it('answers nothing at all when the provider reported nothing', () => {
    // A guessed cost is worse than an absent one: the whole point of agent_runs
    // is that a total is a fact rather than a running estimate.
    expect(costUsd(NO_USAGE, SONNET_5)).toBeNull();
  });
});

describe('the agent_runs row', () => {
  const registry = registryOf([{ id: 'v/model', inputPrice: 2 }], []);
  const model = registry.models.get('v/model');
  if (model === undefined) throw new Error('fixture');

  it('snapshots the price it was billed at, so a later price change cannot rewrite history', () => {
    const row = runRecord({
      purpose: 'review.task_batch',
      model,
      tier: 'full',
      usage: { inputTokens: 1_000, outputTokens: 100, cacheReadTokens: 0 },
      verdictCounts: { approved: 3, vetoed: 1 },
      degradedReason: null,
      startedAt: new Date('2027-05-18T07:00:00Z'),
      finishedAt: new Date('2027-05-18T07:00:04Z'),
    });
    expect(row.price_snapshot).toEqual(model.price);
    expect(row.verdict_counts).toEqual({ approved: 3, vetoed: 1 });
    expect(row.degraded_reason).toBeNull();
  });

  it('records a pass that never reached a model, because a silent one is invisible', () => {
    const row = degradedRunRecord(
      'review.task_batch',
      'no model in the ladder meets the full tier',
      new Date('2027-05-18T07:00:00Z'),
      new Date('2027-05-18T07:00:00Z'),
    );
    expect(row.model_id).toBeNull();
    expect(row.cost_usd).toBeNull();
    expect(row.degraded_reason).toContain('full tier');
  });
});
