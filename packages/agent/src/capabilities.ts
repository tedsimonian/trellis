import type { CapabilityTier } from '@trellis/domain';

/**
 * A capability a model must demonstrably have, not one it claims.
 *
 * Every one of these is measured by `probe.ts` against the model on this
 * platform, because a capability cannot be inferred from a model name. The
 * gateway's own catalogue proves the point: of 210 language models it lists, it
 * tags exactly one as supporting structured output, which is plainly not a
 * description of the world. Advertised capability is not evidence.
 *
 * The list is exactly what the plan's minimum capability contract requires, so
 * a capability nothing in the contract reads is not here. Tool use, vision and
 * streaming are absent for that reason: neither purpose calls a tool, neither
 * sends an image, and both are server-side batch work with nobody waiting on a
 * token.
 */
export type ModelCapability =
  /** Free-form text comes back at all. The floor, and the whole of the reduced tier. */
  | 'text_generation'
  /** A JSON Schema constrains the response and the response validates against it. */
  | 'structured_output'
  /**
   * `enum` is honoured by the schema layer.
   *
   * This is the anti-hallucination mechanism rather than a nicety: a verdict
   * outside `approved` and `vetoed` has to be structurally impossible, not
   * merely unlikely, because the promotion step consumes it as code.
   */
  | 'enum_constraint'
  /** `additionalProperties: false` is honoured. Extra keys are how a field nobody validates arrives. */
  | 'strict_properties'
  /**
   * A schema built out of more than one shape resolves: `anyOf` and `const`.
   *
   * The plan's contract asked for `$ref` alongside `anyOf`, and this is
   * deliberately narrower, because `$ref` is not something this layer ever
   * sends. The AI SDK's Zod converter inlines a reused sub-schema rather than
   * referencing it, measured on 2026-08-13, so a probe for `$ref` would be
   * measuring a keyword no request in this product carries. What the contract
   * was protecting is measured instead: a response assembled from alternative
   * shapes comes back with the right one.
   */
  | 'schema_composition'
  /** Input and output token counts come back, without which cost attribution is an estimate. */
  | 'usage_report';

/**
 * What the reduced tier requires.
 *
 * Enough where the output is one sentence into one template slot and is length
 * checked and claim checked afterwards by the caller.
 */
export const REDUCED_TIER_CAPABILITIES: readonly ModelCapability[] = [
  'text_generation',
  'usage_report',
];

/**
 * What the full tier requires.
 *
 * Required wherever a response is consumed by code rather than read by a
 * person. A model missing any one of these may never serve a full-tier
 * purpose: not with retries, not with an instruction to respond in JSON, and
 * not with a parser that tries its best, because parsing prose into a verdict
 * reintroduces exactly the unguaranteed output the schema exists to prevent.
 */
export const FULL_TIER_CAPABILITIES: readonly ModelCapability[] = [
  'text_generation',
  'structured_output',
  'enum_constraint',
  'strict_properties',
  'schema_composition',
  'usage_report',
];

/** What each tier requires, so a tier is checked in one place. */
const CAPABILITIES_BY_TIER: Readonly<Record<CapabilityTier, readonly ModelCapability[]>> = {
  full: FULL_TIER_CAPABILITIES,
  reduced: REDUCED_TIER_CAPABILITIES,
};

/**
 * Whether a set of measured capabilities meets a tier.
 *
 * @param measured - What the probe suite found the model can actually do.
 * @param tier - The tier being asked for.
 * @returns True when every capability the tier requires was measured.
 */
export function meetsTier(measured: readonly ModelCapability[], tier: CapabilityTier): boolean {
  const held = new Set(measured);
  return CAPABILITIES_BY_TIER[tier].every((capability) => held.has(capability));
}

/**
 * The highest tier a set of measured capabilities earns.
 *
 * A model that fails a probe drops a tier automatically rather than being
 * edited down by hand, which is what keeps the registry honest between runs.
 *
 * @param measured - What the probe suite found.
 * @returns The tier earned, or null where not even the reduced tier is met.
 */
export function earnedTier(measured: readonly ModelCapability[]): CapabilityTier | null {
  if (meetsTier(measured, 'full')) return 'full';
  if (meetsTier(measured, 'reduced')) return 'reduced';
  return null;
}
