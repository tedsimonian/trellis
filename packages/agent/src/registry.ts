import { z } from 'zod';

import { capabilityTierSchema } from '@trellis/domain';

import type { ModelCapability } from './capabilities.js';
import type { CatalogueModel } from './catalogue.js';
import { AGENT_PURPOSE_IDS, type AgentPurposeId, type PriceSnapshot } from './ports.js';

/**
 * The `agent_key_owner` values, as this package writes them.
 *
 * `user` is declared and unused: bring-your-own-model is a design constraint
 * for the MVP rather than a feature, and the column that makes it cheap later
 * is carried from record one.
 */
const keyOwnerSchema = z.enum(['platform', 'user']);

/**
 * One curated registry entry, as `data/models/<provider>/<model>.yaml`.
 *
 * Curated rather than derived, and deliberately thin: everything a machine can
 * read is read instead. The price, the context window and the maximum output
 * come from the pulled catalogue, and the capabilities come from the probe
 * suite, so this file carries only the two things neither can answer. Which is
 * who pays, and why this model is a candidate at all.
 *
 * A model is in the registry because somebody decided it was worth probing. It
 * serves a purpose only once the probes say it can, which is a different
 * question and a different file.
 */
export const registryEntrySchema = z.object({
  /** `provider/model`, the identifier the catalogue, the probes and the routing all key on. */
  id: z.string().regex(/^[a-z0-9.-]+\/[a-z0-9.-]+$/u, 'a model id is provider/model, lower case'),
  key_owner: keyOwnerSchema,
  /**
   * The prefix length below which a provider silently does not cache.
   *
   * Null on every entry today, and null is a statement rather than a gap: no
   * source the gateway publishes states this figure, and a number invented for
   * it would be worse than its absence, because the failure it guards against
   * is silent. The router never assumes a cache hit, so nothing reads a
   * non-null value yet; the field is here so that the day one is published,
   * there is a place for it that is not a constant in a call site.
   */
  min_cacheable_prefix_tokens: z.number().int().positive().nullable(),
  /** Why this model is worth a probe run, in the words of whoever added it. */
  note: z.string().min(1),
});

export type RegistryEntry = z.infer<typeof registryEntrySchema>;

/** One probe's outcome, recorded so a failure says what failed rather than that something did. */
export const probeOutcomeSchema = z.object({
  capability: z.string().min(1),
  passed: z.boolean(),
  /** What was seen, in one line. Present on a pass as well, because a pass is evidence too. */
  detail: z.string().min(1),
});

/**
 * How one round of one judgement case came out.
 *
 * Three states rather than a boolean, and the third is the whole of why: a
 * round the provider never answered is not a wrong answer. The adapter already
 * draws that line, between a `call_failed` transport failure and an
 * `output_rejected` answer that broke its own contract, and until suite 4 the
 * scorer collapsed both into `correct: false`. So a gateway outage during one
 * round of the frost case pushed a model below the bar and made the ladder
 * refuse a routing choice on the strength of a network failure.
 *
 * `wrong` covers everything the model itself got wrong, the schema included: a
 * model that answered unusably did answer, and whether it can hold the shape at
 * all is what the capability probes measure separately.
 */
export const JUDGEMENT_OUTCOMES = ['correct', 'wrong', 'unanswered'] as const;

export type JudgementOutcome = (typeof JUDGEMENT_OUTCOMES)[number];

/**
 * What one model did on one judgement case in one round.
 *
 * The scorer has always known this and the record has always thrown it away,
 * so which case a model missed survived only as a sentence somebody wrote in
 * `README.md` and in the bar's own comment afterwards. Prose a reader has to
 * trust is what let the bar's justification drift from what was measured, and
 * a bar nobody can check is a bar that gets re-litigated every time it is read.
 * Recorded here at the one moment it costs nothing, which is while the run
 * still holds it.
 */
export const judgementCaseOutcomeSchema = z.object({
  /** The case, as `JUDGEMENT_CASES` names it. */
  case: z.string().min(1),
  /** Which round put it, because a case is put more than once and one flake is not a failure. */
  round: z.number().int().positive(),
  /** Whether every candidate in the batch got the verdict the case expects, and if not, why not. */
  outcome: z.enum(JUDGEMENT_OUTCOMES),
  /**
   * What was seen, in one line, or null where the batch was right.
   *
   * On `wrong` it is what the model said instead; on `unanswered` it is the
   * provider's own reason, which is what makes an outage readable months later
   * rather than a hole in a table.
   */
  detail: z.string().min(1).nullable(),
});

export type JudgementCaseOutcome = z.infer<typeof judgementCaseOutcomeSchema>;

/** How a model scored on the judgement cases, where the purpose asks for a score at all. */
export const judgementScoreSchema = z.object({
  /**
   * The rounds the provider answered, which is the denominator.
   *
   * Nonnegative rather than positive: a model every round of which failed at
   * the provider has a record worth committing, because the outcomes below say
   * why, and it is the router that reads a denominator of nought as an
   * unmeasured model rather than the schema refusing the whole file.
   */
  answered: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
  /**
   * The rounds the provider never answered, kept out of both sides.
   *
   * Out of both sides rather than counted against the model, which is the
   * distinction `README.md` already draws about the four-arm experiment: "A run
   * that failed at the provider is left out of both sides of its arm rather
   * than counted as a veto", which is why one of its arms is stated over nine
   * runs rather than twelve. The scorer draws it now too.
   */
  unanswered: z.number().int().nonnegative(),
  /**
   * Every round put, answered or not, in the order they were put.
   *
   * The three figures above are this list counted, and they stay because every
   * reader of a score reads them. Nothing derives them from here, so a record
   * whose totals disagree with its own outcomes is a record that was
   * hand-edited, which is the one thing they cannot hide.
   */
  outcomes: z.array(judgementCaseOutcomeSchema),
});

export type JudgementScore = z.infer<typeof judgementScoreSchema>;

/**
 * The share of answered rounds a model judged correctly, or null where nothing
 * was answered.
 *
 * One function rather than a division at each reader, because the denominator
 * is the thing this change moved and two copies of it is two places for a bar
 * to mean two things.
 *
 * @param score - The committed score.
 * @returns The share, or null where the provider answered no round at all.
 */
export function judgementShare(score: JudgementScore): number | null {
  return score.answered === 0 ? null : score.correct / score.answered;
}

/** What one probe run measured about one model. */
export const conformanceRecordSchema = z.object({
  capabilities: z.array(z.string().min(1)),
  tier: capabilityTierSchema.nullable(),
  probes: z.array(probeOutcomeSchema),
  judgement: judgementScoreSchema.nullable(),
});

export type ConformanceRecord = z.infer<typeof conformanceRecordSchema>;

/** The whole measurement, as `data/models/conformance.json` commits it. */
export const conformanceSchema = z.object({
  probed_at: z.iso.datetime(),
  /**
   * Which probe suite produced this.
   *
   * Bumped whenever a probe is added, changed or removed, because a record
   * measured by an older suite is evidence about an older question. The loader
   * refuses a record from a suite it does not recognise rather than trusting a
   * pass that was never asked for.
   */
  suite_version: z.number().int().positive(),
  models: z.record(z.string(), conformanceRecordSchema),
});

export type Conformance = z.infer<typeof conformanceSchema>;

/**
 * What the router needs to know about a model to route to it safely.
 *
 * Assembled from three sources that each answer exactly one question: the
 * curated entry says who pays, the pulled catalogue says what it costs and how
 * much it holds, and the probe run says what it can actually do. Nothing here
 * is typed in by hand twice.
 */
export interface ModelDescriptor {
  readonly providerId: string;
  readonly modelId: string;
  readonly capabilities: readonly ModelCapability[];
  readonly contextWindowTokens: number;
  readonly maxOutputTokens: number;
  readonly minCacheablePrefixTokens: number | null;
  readonly price: PriceSnapshot;
  readonly keyOwner: 'platform' | 'user';
  /** How the model scored on the judgement cases, where any were run against it. */
  readonly judgement: JudgementScore | null;
  readonly note: string;
}

/**
 * Joins the three sources into one descriptor.
 *
 * @param entry - The curated registry entry.
 * @param catalogue - What the gateway published about the same model.
 * @param conformance - What the probe run measured, or nothing where it has never been probed.
 * @returns The descriptor the router reads.
 */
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

/**
 * One job the layer performs, as `data/models/purposes.yaml` declares it.
 *
 * This is where a model is chosen, and it is the only place. A call site names
 * `id` and nothing else, so retuning the choice is an edit to this file and
 * never to the job.
 */
export const purposeEntrySchema = z.object({
  id: z.enum(AGENT_PURPOSE_IDS),
  tier: capabilityTierSchema,
  /**
   * The largest prompt this purpose assembles, in tokens.
   *
   * Checked against each model's context window, because "the model has enough
   * room" is measured rather than assumed. Estimated from the widest real
   * prompt the purpose builds, with the estimate's own basis stated in the
   * file.
   */
  max_prompt_tokens: z.number().int().positive(),
  /** How much of the judgement set a model must get right to serve this purpose, as a share. */
  min_judgement_score: z.number().min(0).max(1).nullable(),
  /**
   * The models this purpose will use, best first.
   *
   * The first conformant entry is used and the rest are the fallback ladder.
   * Every one of them has to meet the tier on its own; a lower-tier model is
   * never allowed to stand in for a higher-tier one.
   */
  models: z.array(z.string().min(1)).min(1),
  /** What this job actually needs, and why the first model is the cheapest that clears it. */
  reasoning: z.string().min(1),
});

export type PurposeEntry = z.infer<typeof purposeEntrySchema>;

/** The whole job registry. */
export const purposesSchema = z.object({
  purposes: z.array(purposeEntrySchema).min(1),
});

/**
 * Indexes the job registry by purpose.
 *
 * @param purposes - The parsed purposes file.
 * @returns Each job against the identifier its call sites name.
 * @throws {Error} When one purpose is declared twice.
 */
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
