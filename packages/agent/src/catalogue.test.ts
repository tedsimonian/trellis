import { describe, expect, it } from 'vitest';

import { catalogueFromListing, catalogueIndex, catalogueSchema } from './catalogue.js';

/** A listing shaped like the gateway's own, including the parts this reader drops. */
const LISTING = {
  object: 'list',
  data: [
    {
      id: 'vendor/cheap',
      name: 'Cheap',
      type: 'language',
      description: 'marketing prose this reader drops',
      context_window: 128_000,
      max_tokens: 8_192,
      tags: ['tool-use', 'reasoning'],
      pricing: { input: '0.00000005', output: '0.0000004', input_cache_read: '0.000000005' },
    },
    {
      id: 'vendor/unpriced',
      name: 'Unpriced',
      type: 'language',
      context_window: 128_000,
      max_tokens: 8_192,
      pricing: { output: '0.0000004' },
    },
    { id: 'vendor/painter', name: 'Painter', type: 'image', context_window: 0, max_tokens: 0 },
  ],
};

const PULLED_AT = new Date('2026-08-13T00:44:04.998Z');

describe('turning the gateway listing into the committed catalogue', () => {
  const catalogue = catalogueFromListing(LISTING, 'https://example.invalid/v1/models', PULLED_AT);

  it('states prices per million tokens exactly, not as binary noise', () => {
    // 5e-8 multiplied by a million is 0.049999999999999996 in floating point,
    // which would make every price diff unreadable and every figure slightly
    // untrue. The conversion moves the decimal point instead.
    const model = catalogueIndex(catalogue).get('vendor/cheap');
    expect(model?.input_usd_per_mtok).toBe(0.05);
    expect(model?.output_usd_per_mtok).toBe(0.4);
    expect(model?.cache_read_usd_per_mtok).toBe(0.005);
  });

  it('drops a model with no published price rather than treating it as free', () => {
    expect(catalogueIndex(catalogue).has('vendor/unpriced')).toBe(false);
  });

  it('keeps only the models that generate text', () => {
    expect(catalogue.models.map((model) => model.id)).toEqual(['vendor/cheap']);
  });

  it('records when it was pulled and where from, because a price is a fact about a day', () => {
    expect(catalogue.pulled_at).toBe(PULLED_AT.toISOString());
    expect(catalogue.source).toBe('https://example.invalid/v1/models');
  });

  it('produces something the schema the loader reads will accept', () => {
    expect(catalogueSchema.safeParse(catalogue).success).toBe(true);
  });

  it('survives a model type it has never seen, because the gateway adds them without notice', () => {
    const withNewType = {
      data: [...LISTING.data, { id: 'vendor/new', name: 'New', type: 'holography' }],
    };
    expect(() =>
      catalogueFromListing(withNewType, 'https://example.invalid', PULLED_AT),
    ).not.toThrow();
  });
});
