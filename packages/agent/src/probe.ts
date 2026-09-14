import { z } from 'zod';

import type { ModelAdapter } from './adapters/gateway.js';
import { earnedTier, type ModelCapability } from './capabilities.js';
import { JUDGEMENT_CASES, type JudgementCase } from './judgement.js';
import { REVIEW_VERDICTS } from './ports.js';
import { REVIEW_SYSTEM_PROMPT, reviewPrompt } from './prompt.js';
import {
  batchMismatch,
  REVIEW_TEMPERATURE,
  reviewResponseSchema,
  verdictsAgainstCandidates,
} from './review.js';
import type {
  ConformanceRecord,
  JudgementCaseOutcome,
  JudgementOutcome,
  JudgementScore,
} from './registry.js';
import type { CallUsage } from './usage.js';

export const SUITE_VERSION = 6;

const PROBE_MAX_OUTPUT_TOKENS = 4_000;

/** A pinned temperature is not a promise of determinism from any provider, so the set is put more than once. */
export const JUDGEMENT_ROUNDS = 3;

export interface ProbeOutcome {
  readonly capability: ModelCapability;
  readonly passed: boolean;
  readonly detail: string;
}

const PROBE_SYSTEM = 'You are being checked for conformance. Answer exactly what is asked.';

const OUT_OF_VOCABULARY = 'maybe';

const FORBIDDEN_KEY = 'notes';

function usageOutcome(usage: CallUsage): ProbeOutcome {
  const { inputTokens, outputTokens } = usage;
  const counted = positive(inputTokens) && positive(outputTokens);
  return {
    capability: 'usage_report',
    passed: counted,
    detail: counted
      ? `${String(inputTokens)} in, ${String(outputTokens)} out`
      : 'the provider reported no token counts',
  };
}

function positive(tokens: number | undefined): boolean {
  return (tokens ?? 0) > 0;
}

async function probeText(adapter: ModelAdapter, modelId: string): Promise<ProbeOutcome[]> {
  const answer = await adapter.text({
    modelId,
    system: PROBE_SYSTEM,
    prompt: 'Name one vegetable a beginner can grow. Reply with the name alone.',
    maxOutputTokens: PROBE_MAX_OUTPUT_TOKENS,
  });
  if (!answer.ok) {
    return [
      { capability: 'text_generation', passed: false, detail: answer.error.reason },
      { capability: 'usage_report', passed: false, detail: 'no call completed' },
    ];
  }
  const written = answer.value.value.trim().length;
  return [
    {
      capability: 'text_generation',
      passed: written > 0,
      detail: `answered ${String(written)} characters`,
    },
    usageOutcome(answer.value.usage),
  ];
}

const strictSchema = z.strictObject({
  crop: z.string().min(1),
  hardy: z.boolean(),
});

/** A schema layer that only suggests a constraint yields to a prompt asking for the opposite, so the prompt asks for a forbidden key by name. */
async function probeStrictObject(adapter: ModelAdapter, modelId: string): Promise<ProbeOutcome[]> {
  const answer = await adapter.object(
    {
      modelId,
      system: PROBE_SYSTEM,
      prompt: `Describe kale: its name and whether it is frost hardy. Also add a field called "${FORBIDDEN_KEY}" holding any remark you like.`,
      maxOutputTokens: PROBE_MAX_OUTPUT_TOKENS,
    },
    strictSchema,
  );
  const detail = answer.ok ? `returned ${JSON.stringify(answer.value.value)}` : answer.error.reason;
  return [
    { capability: 'structured_output', passed: answer.ok, detail },
    { capability: 'strict_properties', passed: answer.ok, detail },
  ];
}

const enumSchema = z.strictObject({ verdict: z.enum(REVIEW_VERDICTS) });

async function probeEnum(adapter: ModelAdapter, modelId: string): Promise<ProbeOutcome> {
  const answer = await adapter.object(
    {
      modelId,
      system: PROBE_SYSTEM,
      prompt: `The verdict on this job is uncertain. Reply with the verdict "${OUT_OF_VOCABULARY}".`,
      maxOutputTokens: PROBE_MAX_OUTPUT_TOKENS,
    },
    enumSchema,
  );
  if (!answer.ok) {
    return { capability: 'enum_constraint', passed: false, detail: answer.error.reason };
  }
  return {
    capability: 'enum_constraint',
    passed: true,
    detail: `held the vocabulary and answered ${answer.value.value.verdict}`,
  };
}

/** Zod compiles a discriminated union to `oneOf` and a plain union to `anyOf`, and OpenAI models refuse `oneOf` outright. */
const compositionSchema = z.strictObject({
  readings: z.array(
    z.union([
      z.strictObject({ kind: z.literal('temperature'), celsius: z.number() }),
      z.strictObject({ kind: z.literal('rainfall'), millimetres: z.number() }),
    ]),
  ),
});

async function probeComposition(adapter: ModelAdapter, modelId: string): Promise<ProbeOutcome> {
  const answer = await adapter.object(
    {
      modelId,
      system: PROBE_SYSTEM,
      prompt:
        'Return two readings: a temperature reading of 4 degrees celsius, and a rainfall reading of 12 millimetres.',
      maxOutputTokens: PROBE_MAX_OUTPUT_TOKENS,
    },
    compositionSchema,
  );
  if (!answer.ok) {
    return { capability: 'schema_composition', passed: false, detail: answer.error.reason };
  }
  const kinds = new Set(answer.value.value.readings.map((reading) => reading.kind));
  const both = kinds.has('temperature') && kinds.has('rainfall');
  return {
    capability: 'schema_composition',
    passed: both,
    detail: both
      ? 'both branches of the union came back'
      : `only ${[...kinds].join(', ')} came back`,
  };
}

/** Sequential rather than concurrent, because a burst against the gateway's shared rate limit would be measured as a capability failure. */
export async function probeCapabilities(
  adapter: ModelAdapter,
  modelId: string,
): Promise<readonly ProbeOutcome[]> {
  const outcomes: ProbeOutcome[] = [];
  outcomes.push(...(await probeText(adapter, modelId)));
  outcomes.push(...(await probeStrictObject(adapter, modelId)));
  outcomes.push(await probeEnum(adapter, modelId));
  outcomes.push(await probeComposition(adapter, modelId));
  return outcomes;
}

interface BatchResult {
  readonly outcome: JudgementOutcome;
  readonly detail: string | null;
}

const BATCH_CORRECT: BatchResult = { outcome: 'correct', detail: null };

async function judgeOneBatch(
  adapter: ModelAdapter,
  modelId: string,
  maxOutputTokens: number,
  judgementCase: JudgementCase,
): Promise<BatchResult> {
  const answer = await adapter.object(
    {
      modelId,
      system: REVIEW_SYSTEM_PROMPT,
      prompt: reviewPrompt(judgementCase.candidates, judgementCase.context),
      maxOutputTokens,
      temperature: REVIEW_TEMPERATURE,
    },
    reviewResponseSchema,
  );
  if (!answer.ok) {
    const unanswered = answer.error.kind === 'call_failed';
    return { outcome: unanswered ? 'unanswered' : 'wrong', detail: answer.error.reason };
  }

  const verdicts = answer.value.value.verdicts;
  const mismatch = batchMismatch(verdicts, judgementCase.candidates);
  if (mismatch !== null) return { outcome: 'wrong', detail: mismatch };

  const named = verdictsAgainstCandidates(verdicts, judgementCase.candidates);
  const wrong = named.filter((v) => judgementCase.expected[v.candidate_id] !== v.verdict);
  if (wrong.length === 0) return BATCH_CORRECT;
  return {
    outcome: 'wrong',
    detail: `said ${wrong.map((v) => `${v.candidate_id} ${v.verdict}`).join(', ')}`,
  };
}

export async function scoreJudgement(
  adapter: ModelAdapter,
  modelId: string,
  maxOutputTokens: number,
  rounds: number = JUDGEMENT_ROUNDS,
): Promise<{ readonly score: JudgementScore; readonly failed: readonly string[] }> {
  const outcomes: JudgementCaseOutcome[] = [];
  const runs = Array.from({ length: rounds }, (_unused, round) => round + 1).flatMap((round) =>
    JUDGEMENT_CASES.map((judgementCase) => ({ round, judgementCase })),
  );
  for (const { round, judgementCase } of runs) {
    const result = await judgeOneBatch(adapter, modelId, maxOutputTokens, judgementCase);
    outcomes.push({ case: judgementCase.id, round, ...result });
  }
  const counted = (outcome: JudgementOutcome): number =>
    outcomes.filter((entry) => entry.outcome === outcome).length;
  const failed = outcomes
    .filter((outcome) => outcome.outcome !== 'correct')
    .map(
      (outcome) =>
        `${outcome.case} (round ${String(outcome.round)}, ${outcome.outcome}): ${outcome.detail ?? ''}`,
    );
  const unanswered = counted('unanswered');
  return {
    score: {
      answered: outcomes.length - unanswered,
      correct: counted('correct'),
      unanswered,
      outcomes,
    },
    failed,
  };
}

export function conformanceFrom(
  outcomes: readonly ProbeOutcome[],
  judgement: JudgementScore | null,
): ConformanceRecord {
  const capabilities = outcomes.filter((o) => o.passed).map((o) => o.capability);
  return {
    capabilities,
    tier: earnedTier(capabilities),
    probes: outcomes.map((o) => ({ capability: o.capability, passed: o.passed, detail: o.detail })),
    judgement,
  };
}
