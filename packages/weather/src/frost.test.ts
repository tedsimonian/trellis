import { FROST_BAND_THRESHOLDS } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  MULTI_MODEL_MEMBERS,
  ensembleProvider,
  frostBandFor,
  frostProviderFor,
  multiModelProvider,
} from './frost.js';

describe('the band thresholds', () => {
  it('live in one table keyed by resolution, so switching tiers is a configuration change', () => {
    expect(Object.keys(FROST_BAND_THRESHOLDS).sort()).toEqual([
      'ensemble',
      'multi_model',
      'observed',
    ]);
  });

  it('maps the ensemble thresholds exactly as the plan states them', () => {
    expect(frostBandFor(0.6, 'ensemble')).toBe('high');
    expect(frostBandFor(0.59, 'ensemble')).toBe('elevated');
    expect(frostBandFor(0.3, 'ensemble')).toBe('elevated');
    expect(frostBandFor(0.29, 'ensemble')).toBe('watch');
    expect(frostBandFor(0.1, 'ensemble')).toBe('watch');
    expect(frostBandFor(0.09, 'ensemble')).toBe('none');
  });

  it('leaves the watch band unreachable on the free multi-model path', () => {
    // Four models can only produce 0, 0.25, 0.5, 0.75 and 1. Nothing sits
    // between 0 and 0.25, so `watch` is arithmetically out of reach and the
    // free tier ships three bands. This test exists so the degradation is
    // recorded rather than discovered.
    const reachable = [0, 0.25, 0.5, 0.75, 1].map((share) => frostBandFor(share, 'multi_model'));
    expect(reachable).toEqual(['none', 'elevated', 'elevated', 'high', 'high']);
    expect(reachable).not.toContain('watch');
  });

  it('maps an observed frost straight to high and an observed dry night to none', () => {
    expect(frostBandFor(1, 'observed')).toBe('high');
    expect(frostBandFor(0, 'observed')).toBe('none');
  });
});

describe('the multi-model provider', () => {
  it('reads four national models', () => {
    expect(MULTI_MODEL_MEMBERS).toHaveLength(4);
  });

  it('counts the share below freezing', () => {
    const result = multiModelProvider.compute([-1.2, 0.4, 2.1, 3.0]);
    expect(result?.probability).toBe(0.25);
    expect(result?.band).toBe('elevated');
    expect(result?.resolution).toBe('multi_model');
    expect(result?.memberCount).toBe(4);
  });

  it('treats exactly zero as a frost, because zero is the threshold', () => {
    expect(multiModelProvider.compute([0, 5, 5, 5])?.probability).toBe(0.25);
  });

  it('reports no frost when no model sees one', () => {
    const result = multiModelProvider.compute([4, 5, 6, 7]);
    expect(result?.probability).toBe(0);
    expect(result?.band).toBe('none');
  });

  it('works on a partial response rather than assuming a missing model saw nothing', () => {
    // Three models replied. The share is out of three, not out of four, which
    // is the difference between a real probability and a silently diluted one.
    const result = multiModelProvider.compute([-1, -1, 5]);
    expect(result?.probability).toBeCloseTo(2 / 3);
    expect(result?.memberCount).toBe(3);
  });

  it('answers nothing at all when no model answered, rather than a share of nought', () => {
    // The silence of every model is not four models agreeing. A share of nought
    // with the `none` band reads as agreement to everything downstream, raises
    // no frost card and wakes nobody, which is the one failure a gardener
    // cannot recover from once the plants are dead.
    expect(multiModelProvider.compute([])).toBeNull();
  });

  it('counts the members that answered and never raises the count to reach one', () => {
    // The count is what tells a confident forecast from a thin one, so a floor
    // of one would report a model that does not exist on exactly the day the
    // reader most needs to know that none did.
    expect(multiModelProvider.compute([-1])?.memberCount).toBe(1);
    expect(multiModelProvider.compute([])).toBeNull();
  });
});

describe('the ensemble provider', () => {
  it('resolves finer than the multi-model path, which is the whole reason it costs money', () => {
    const members = Array.from({ length: 50 }, (_, index) => (index < 16 ? -0.5 : 3));
    const result = ensembleProvider.compute(members);
    expect(result?.probability).toBeCloseTo(0.32);
    expect(result?.band).toBe('elevated');
    expect(result?.resolution).toBe('ensemble');
  });

  it('answers nothing at all on an empty ensemble, the same as the free path', () => {
    // The paid path carries the same defect and is fixed in the same change, so
    // buying a plan can never quietly reintroduce the night nobody forecast.
    expect(ensembleProvider.compute([])).toBeNull();
  });

  it('would warn where the free path stays silent', () => {
    // Twelve percent of ensemble members below freezing raises a watch. The
    // same night seen by four national models, none of which quite crosses
    // zero, produces nothing at all. That gap is the cost of the free tier,
    // stated as a test rather than as a caveat in a document.
    const members = Array.from({ length: 50 }, (_, index) => (index < 6 ? -0.5 : 3));
    expect(ensembleProvider.compute(members)?.band).toBe('watch');
    expect(multiModelProvider.compute([0.4, 1.1, 0.9, 2.0])?.band).toBe('none');
  });
});

describe('provider selection', () => {
  it('is a configuration lookup and nothing more', () => {
    expect(frostProviderFor('multi_model').resolution).toBe('multi_model');
    expect(frostProviderFor('ensemble').resolution).toBe('ensemble');
  });
});
