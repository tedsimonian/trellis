import { z } from 'zod';

import { capabilityTierSchema } from '@trellis/domain';

import type { ModelCapability } from './capabilities.js';
import type { CatalogueModel } from './catalogue.js';
import { AGENT_PURPOSE_IDS, type AgentPurposeId, type PriceSnapshot } from './ports.js';

const keyOwnerSchema = z.enum(['platform', 'user']);

export const registryEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9.-]+\/[a-z0-9.-]+$/u, 'a model id is provider/model, lower case'),
  key_owner: keyOwnerSchema,
  /** No provider publishes the prefix length below which it silently does not cache, so null says the figure is unknown rather than zero. */
  min_cacheable_prefix_tokens: z.number().int().positive().nullable(),
  note: z.string().min(1),
});

export type RegistryEntry = z.infer<typeof registryEntrySchema>;

export const probeOutcomeSchema = z.object({
  capability: z.string().min(1),
  passed: z.boolean(),
  detail: z.string().min(1),
});

export const JUDGEMENT_OUTCOMES = ['correct', 'wrong', 'unanswered'] as const;

export type JudgementOutcome = (typeof JUDGEMENT_OUTCOMES)[number];

export const judgementCaseOutcomeSchema = z.object({
  case: z.string().min(1),
  round: z.number().int().positive(),
  outcome: z.enum(JUDGEMENT_OUTCOMES),
  detail: z.string().min(1).nullable(),
});

export type JudgementCaseOutcome = z.infer<typeof judgementCaseOutcomeSchema>;

export const judgementScoreSchema = z.object({
  answered: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
  unanswered: z.number().int().nonnegative(),
  outcomes: z.array(judgementCaseOutcomeSchema),
});

export type JudgementScore = z.infer<typeof judgementScoreSchema>;

export function judgementShare(score: JudgementScore): number | null {
  return score.answered === 0 ? null : score.correct / score.answered;
}

export const conformanceRecordSchema = z.object({
  capabilities: z.array(z.string().min(1)),
  tier: capabilityTierSchema.nullable(),
  probes: z.array(probeOutcomeSchema),
  judgement: judgementScoreSchema.nullable(),
});

export type ConformanceRecord = z.infer<typeof conformanceRecordSchema>;

export const conformanceSchema = z.object({
  probed_at: z.iso.datetime(),
  suite_version: z.number().int().positive(),
  models: z.record(z.string(), conformanceRecordSchema),
});

export type Conformance = z.infer<typeof conformanceSchema>;

export interface ModelDescriptor {
  readonly providerId: string;
  readonly modelId: string;
  readonly capabilities: readonly ModelCapability[];
  readonly contextWindowTokens: number;
  readonly maxOutputTokens: number;
  readonly minCacheablePrefixTokens: number | null;
  readonly price: PriceSnapshot;
  readonly keyOwner: 'platform' | 'user';
  readonly judgement: JudgementScore | null;
  readonly note: string;
}

export function describeModel(
  entry: RegistryEntry,
  catalogue: CatalogueModel,
  conformance: ConformanceRecord | undefined,
): ModelDescriptor {
  const [providerId] = entry.id.split('/');
  return {
    providerId: providerId ?? entry.id,
    modelId: entry.id,
    capabilities: (conformance?.capabilities ?? []) as readonly ModelCapability[],
    contextWindowTokens: catalogue.context_window,
    maxOutputTokens: catalogue.max_output_tokens,
    minCacheablePrefixTokens: entry.min_cacheable_prefix_tokens,
    price: {
      input_usd_per_mtok: catalogue.input_usd_per_mtok,
      output_usd_per_mtok: catalogue.output_usd_per_mtok,
      cache_read_usd_per_mtok: catalogue.cache_read_usd_per_mtok,
    },
    keyOwner: entry.key_owner,
    judgement: conformance?.judgement ?? null,
    note: entry.note,
  };
}

export const purposeEntrySchema = z.object({
  id: z.enum(AGENT_PURPOSE_IDS),
  tier: capabilityTierSchema,
  max_prompt_tokens: z.number().int().positive(),
  min_judgement_score: z.number().min(0).max(1).nullable(),
  models: z.array(z.string().min(1)).min(1),
  reasoning: z.string().min(1),
});

export type PurposeEntry = z.infer<typeof purposeEntrySchema>;

export const purposesSchema = z.object({
  purposes: z.array(purposeEntrySchema).min(1),
});

export function purposeIndex(
  purposes: readonly PurposeEntry[],
): ReadonlyMap<AgentPurposeId, PurposeEntry> {
  const index = new Map<AgentPurposeId, PurposeEntry>();
  for (const purpose of purposes) {
    if (index.has(purpose.id)) throw new Error(`Purpose ${purpose.id} is declared twice.`);
    index.set(purpose.id, purpose);
  }
  return index;
}
