import { describe, expect, it } from 'vitest';

import {
  earnedTier,
  FULL_TIER_CAPABILITIES,
  meetsTier,
  REDUCED_TIER_CAPABILITIES,
} from './capabilities.js';

describe('the capability contract', () => {
  it('admits a model that measured everything the full tier asks for', () => {
    expect(earnedTier(FULL_TIER_CAPABILITIES)).toBe('full');
  });

  it('drops a model a tier when one probe fails, rather than being told to', () => {
    const missingEnums = FULL_TIER_CAPABILITIES.filter((c) => c !== 'enum_constraint');
    expect(earnedTier(missingEnums)).toBe('reduced');
    expect(meetsTier(missingEnums, 'full')).toBe(false);
  });

  it('gives no tier at all to a model that cannot report what it spent', () => {
    // Without a usage block the whole cost model is an estimate, which is the
    // one thing agent_runs exists to prevent.
    expect(earnedTier(['text_generation'])).toBeNull();
  });

  it('holds the reduced tier to text and a usage report and nothing else', () => {
    expect([...REDUCED_TIER_CAPABILITIES].sort()).toEqual(['text_generation', 'usage_report']);
    expect(meetsTier(REDUCED_TIER_CAPABILITIES, 'reduced')).toBe(true);
  });
});
