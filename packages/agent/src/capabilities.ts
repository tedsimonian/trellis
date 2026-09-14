import type { CapabilityTier } from '@trellis/domain';

export type ModelCapability =
  | 'text_generation'
  | 'structured_output'
  | 'enum_constraint'
  | 'strict_properties'
  /** The AI SDK's Zod converter inlines a reused sub-schema, so no request this layer sends carries `$ref`. */
  | 'schema_composition'
  | 'usage_report';

export const REDUCED_TIER_CAPABILITIES: readonly ModelCapability[] = [
  'text_generation',
  'usage_report',
];

export const FULL_TIER_CAPABILITIES: readonly ModelCapability[] = [
  'text_generation',
  'structured_output',
  'enum_constraint',
  'strict_properties',
  'schema_composition',
  'usage_report',
];

const CAPABILITIES_BY_TIER: Readonly<Record<CapabilityTier, readonly ModelCapability[]>> = {
  full: FULL_TIER_CAPABILITIES,
  reduced: REDUCED_TIER_CAPABILITIES,
};

export function meetsTier(measured: readonly ModelCapability[], tier: CapabilityTier): boolean {
  const held = new Set(measured);
  return CAPABILITIES_BY_TIER[tier].every((capability) => held.has(capability));
}

export function earnedTier(measured: readonly ModelCapability[]): CapabilityTier | null {
  if (meetsTier(measured, 'full')) return 'full';
  if (meetsTier(measured, 'reduced')) return 'reduced';
  return null;
}
