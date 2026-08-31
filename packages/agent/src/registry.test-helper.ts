import type { ModelAdapter, ModelAnswer, ModelRequest } from './adapters/gateway.js';
import type { Catalogue } from './catalogue.js';
import type { ModelRegistry } from './load.js';
import { AGENT_PURPOSE_IDS, type AgentPurposeId } from './ports.js';
import {
  describeModel,
  type ConformanceRecord,
  type JudgementCaseOutcome,
  type PurposeEntry,
} from './registry.js';
import type { ModelCapability } from './capabilities.js';
import { err, ok, type Result } from '@trellis/domain';

/**
 * The fixtures the routing and port tests are built from.
 *
 * Hand-built rather than loaded, because these tests are about the ladder and
 * not about the committed registry. The one test that reads `data/models` is
 * `registry.test.ts`, which is the offline gate over the real files.
 */

/** Everything the full tier asks for, so a fixture model can be admitted in one line. */
const ALL_CAPABILITIES: readonly ModelCapability[] = [
  'text_generation',
  'structured_output',
  'enum_constraint',
  'strict_properties',
  'schema_composition',
  'usage_report',
];

/** How a test names a model, before the boilerplate is filled in. */
export interface ModelSketch {
  readonly id: string;
  readonly capabilities?: readonly ModelCapability[];
  readonly contextWindow?: number;
  readonly judgement?: JudgementSketch | null;
  readonly inputPrice?: number;
}

/** A context window nothing in these tests bumps against. */
const ROOMY_CONTEXT = 200_000;

/** How a test states a judgement score, in the three figures the record keeps. */
export interface JudgementSketch {
  /** Rounds the provider answered, which is the denominator the bar is read against. */
  readonly answered: number;
  readonly correct: number;
  /** Rounds the provider never answered, which are out of both sides. Nought unless stated. */
  readonly unanswered?: number;
}

/** What one sketched round says about itself, given where it falls in the sketch. */
function sketchedOutcome(index: number, score: JudgementSketch): JudgementCaseOutcome {
  if (index >= score.answered) {
    return {
      case: `sketch-${String(index + 1)}`,
      round: 1,
      outcome: 'unanswered',
      detail: 'the sketch says the provider never answered this one',
    };
  }
  const correct = index < score.correct;
  return {
    case: `sketch-${String(index + 1)}`,
    round: 1,
    outcome: correct ? 'correct' : 'wrong',
    detail: correct ? null : 'the sketch says this one was missed',
  };
}

/**
 * Fills a sketch's figures out into the per-round outcomes the record now
 * carries, so a fixture cannot state a total its own list disagrees with.
 *
 * The case names are this helper's own. A sketch states a score rather than a
 * run, so there is no real case behind it to name, and borrowing an id from
 * `JUDGEMENT_CASES` would make a fixture read as a measurement of a case that
 * was never put.
 *
 * @param score - The sketch's figures, or nothing where it was never scored.
 * @returns The score with its outcomes, or null.
 */
function judgementFrom(score: JudgementSketch | null): ConformanceRecord['judgement'] {
  if (score === null) return null;
  const unanswered = score.unanswered ?? 0;
  return {
    answered: score.answered,
    correct: score.correct,
    unanswered,
    outcomes: Array.from({ length: score.answered + unanswered }, (_unused, index) =>
      sketchedOutcome(index, score),
    ),
  };
}

/** Builds a registry from a set of sketched models and a set of purposes. */
export function registryOf(
  models: readonly ModelSketch[],
  purposes: readonly PurposeEntry[],
): ModelRegistry {
  const catalogue: Catalogue = {
    pulled_at: '2026-08-13T00:00:00.000Z',
    source: 'https://example.invalid/v1/models',
    models: models.map((sketch) => ({
      id: sketch.id,
      name: sketch.id,
      context_window: sketch.contextWindow ?? ROOMY_CONTEXT,
      max_output_tokens: 8_192,
      input_usd_per_mtok: sketch.inputPrice ?? 1,
      output_usd_per_mtok: 5,
      cache_read_usd_per_mtok: null,
      tags: [],
    })),
  };

  const conformance: Record<string, ConformanceRecord> = {};
  for (const sketch of models) {
    const capabilities = sketch.capabilities ?? ALL_CAPABILITIES;
    conformance[sketch.id] = {
      capabilities: [...capabilities],
      tier: capabilities.length === ALL_CAPABILITIES.length ? 'full' : 'reduced',
      probes: [],
      judgement: judgementFrom(sketch.judgement ?? null),
    };
  }

  const descriptors = new Map(
    models.map((sketch, index) => {
      const catalogued = catalogue.models[index];
      if (catalogued === undefined) throw new Error('a sketch with no catalogue entry');
      return [
        sketch.id,
        describeModel(
          { id: sketch.id, key_owner: 'platform', min_cacheable_prefix_tokens: null, note: 'test' },
          catalogued,
          conformance[sketch.id],
        ),
      ] as const;
    }),
  );

  return {
    catalogue,
    conformance: { probed_at: '2026-08-13T00:00:00.000Z', suite_version: 1, models: conformance },
    models: descriptors,
    purposes: new Map(purposes.map((purpose) => [purpose.id, purpose])),
  };
}

/** A purpose, with everything a test does not care about filled in. */
export function purposeOf(
  id: AgentPurposeId,
  models: readonly string[],
  overrides: Partial<PurposeEntry> = {},
): PurposeEntry {
  return {
    id,
    tier: 'full',
    max_prompt_tokens: 20_000,
    min_judgement_score: null,
    models: [...models],
    reasoning: 'a fixture',
    ...overrides,
  };
}

/** Every purpose the layer declares, so a fixture registry is never missing one. */
export function everyPurpose(models: readonly string[]): readonly PurposeEntry[] {
  return AGENT_PURPOSE_IDS.map((id) => purposeOf(id, models));
}

/** What a stub adapter should do with the next call. */
export type StubAnswer =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'object'; readonly value: unknown }
  | { readonly kind: 'failure'; readonly failure: 'call_failed' | 'output_rejected' };

/** The token counts every stub call reports, so a cost assertion has something to read. */
export const STUB_USAGE = { inputTokens: 1_000, outputTokens: 100, cacheReadTokens: 0 } as const;

/** Records what an adapter was asked, so a test can assert on the prompt as well as the answer. */
export interface StubAdapter extends ModelAdapter {
  readonly requests: readonly ModelRequest[];
}

/**
 * An adapter that answers from a script rather than from a model.
 *
 * The live path is exercised by `pnpm agent:probe`, which is a real run against
 * real models and is what admits one to the registry. These tests are about the
 * decisions around the call, so they stub the call itself.
 */
export function stubAdapter(answers: readonly StubAnswer[]): StubAdapter {
  const requests: ModelRequest[] = [];
  const queue = [...answers];

  function next<TValue>(
    request: ModelRequest,
  ): Result<ModelAnswer<TValue>, { kind: 'call_failed' | 'output_rejected'; reason: string }> {
    requests.push(request);
    const answer = queue.shift();
    if (answer === undefined) throw new Error('the stub adapter ran out of scripted answers');
    if (answer.kind === 'failure') {
      return err({ kind: answer.failure, reason: 'scripted failure' });
    }
    const value = answer.kind === 'text' ? answer.text : answer.value;
    return ok({ value: value as TValue, usage: STUB_USAGE, resolvedProvider: 'stub' });
  }

  return {
    requests,
    text: (request) => Promise.resolve(next<string>(request)),
    object: (request) => Promise.resolve(next(request)),
    listModels: () => Promise.resolve({ source: 'https://example.invalid/v1/models', body: {} }),
  };
}
