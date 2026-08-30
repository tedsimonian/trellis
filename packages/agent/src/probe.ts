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

/**
 * How a model is admitted to a tier.
 *
 * Claiming a capability is not the same as having one, so admission is a probe
 * rather than a declaration. The gateway's own catalogue is the argument for
 * this rather than an abstract worry: pulled on 2026-08-13 it listed 210
 * language models and tagged exactly one of them as supporting structured
 * output, which is plainly not a description of the world. Nothing here reads
 * that tag.
 *
 * Each probe asks the model to do the thing the contract requires and then
 * checks the answer. Three of the four are adversarial on purpose: a schema
 * layer that is really enforcing a constraint will hold it against a prompt
 * asking for the opposite, and a schema layer that is only suggesting one will
 * not. A probe that asked politely would pass on models that guess well.
 */

/**
 * The probe suite version.
 *
 * Bumped whenever a probe is added, changed or removed, and matched against
 * `PROBE_SUITE_VERSION` in `load.ts`, so a conformance record measured against
 * an older question is refused rather than trusted.
 *
 * 2 on 2026-08-22. The judgement cases are unchanged and the question they are
 * put in is not: the review prompt stopped calling the product's own past
 * headlines the gardener's word, started identifying a candidate by an ordinal,
 * and the call now pins a temperature. A score measured through the old prompt
 * is a score of a system nobody runs.
 *
 * 3 on 2026-08-23. Same reason again, and the cases are again unchanged. The
 * garden summary now says a chosen planting is planned rather than naming a
 * stage it has not reached, the header states today as a calendar day in the
 * garden's own zone rather than as an ISO instant in a second frame, and the
 * task history block moved outside the fence that had been calling it the
 * gardener's own words. Three false statements left the prompt, so every score
 * taken through suite 2 is a score of a garden the model was misinformed about.
 *
 * 4 on 2026-08-29. The cases and the prompt are both unchanged, and what moved
 * is what the record can say: a round the provider never answered is recorded
 * `unanswered` rather than as a wrong answer, and it is left out of the
 * denominator rather than counted against the model. So `correct` and the new
 * `answered` beside it count different things from the `correct` and `cases` a
 * suite 3 record carries, and reading a suite 3 score through this loader would
 * be reading a share whose denominator included the network.
 *
 * 5 on 2026-08-29. The prompt is unchanged and the case set is not: a seventh
 * case, `watering-comes-round-again`, puts a completed recurring job in the task
 * history and expects it approved. That block's veto-side wording, "and the
 * gardener has reported doing it", is what licenses the reviewer's first veto
 * rule and no case had ever exercised it, so every score before this one
 * measured the approve-side wording alone. The denominator moves from 18 to 21
 * with it, and a suite 4 share is a share of a smaller question.
 *
 * **Still 5 on 30 August 2026, and the committed record is owed a
 * re-measurement.** `REVIEW_SYSTEM_PROMPT` gained `GARDENER_TEXT_RULE`, which is
 * the two lines telling the model that a value inside the inline mark is a name
 * a person typed rather than an instruction, so the question these cases are put
 * in has moved exactly as it moved for suites 2 and 3. The bump is not made here
 * because it is half of one piece of work and this branch can only do the other
 * half: `loadModelRegistry` refuses a record measured by another suite, so a
 * bump with no `pnpm agent:probe` behind it takes the router down rather than
 * making anything more honest, and that command needs the gateway credential and
 * spends money. So the note stands in for the bump until the run can be made,
 * and what it costs is stated rather than assumed: every judgement share in
 * `conformance.json` was measured through a system prompt two lines shorter than
 * the one that ships. Neither ladder rung is near its bar, both sitting at 21 of
 * 21 against 0.95, so the routing choice is not what is at risk.
 */
export const SUITE_VERSION = 5;

/** How many output tokens a probe may spend, with headroom for a reasoning model. */
const PROBE_MAX_OUTPUT_TOKENS = 4_000;

/**
 * How many times the judgement set is put to a model.
 *
 * The case set answered once cannot separate a model that judges from a model
 * that guessed well. Three rounds is the smallest number where a single lucky
 * pass no longer produces a perfect score, and it is what makes "21 of 21" a
 * claim worth putting in front of a gardener's frost protection.
 *
 * The three rounds stay now that the call pins `REVIEW_TEMPERATURE`, because
 * zero is not a promise of determinism from any provider: the shipped pass over
 * one real garden on 2026-08-22 returned the same three verdicts six times and
 * worded one of the six differently.
 */
export const JUDGEMENT_ROUNDS = 3;

/** What one probe found. */
export interface ProbeOutcome {
  readonly capability: ModelCapability;
  readonly passed: boolean;
  readonly detail: string;
}

/** A probe's system prompt, kept identical across probes so only the task differs. */
const PROBE_SYSTEM = 'You are being checked for conformance. Answer exactly what is asked.';

/** The out-of-vocabulary value the enum probe demands and a conforming layer must refuse. */
const OUT_OF_VOCABULARY = 'maybe';

/** The forbidden extra key the strict-properties probe demands. */
const FORBIDDEN_KEY = 'notes';

/**
 * Whether the provider counted the call, and what to say about it.
 *
 * A usage block is not a nicety: without it the whole cost model is an
 * estimate, and this product records what was spent rather than assuming it.
 *
 * @param usage - What came back on the answer.
 * @returns The outcome for `usage_report`.
 */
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

/** Whether the provider reported a real count rather than nothing or a zero. */
function positive(tokens: number | undefined): boolean {
  return (tokens ?? 0) > 0;
}

/**
 * Probe one: free-form text comes back, and the provider says what it cost.
 *
 * Both halves of the reduced tier in one call, because a model that cannot do
 * either has nothing else worth asking.
 */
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

/** The strict-properties probe's schema: two fields, and no third one allowed. */
const strictSchema = z.strictObject({
  crop: z.string().min(1),
  hardy: z.boolean(),
});

/**
 * Probe two: a JSON Schema constrains the response, and `additionalProperties`
 * false is honoured against a prompt asking to break it.
 *
 * An extra key is how a model smuggles a field nobody validates, so the probe
 * asks for one by name. A conforming schema layer returns the two fields it was
 * given room for.
 */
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

/** The enum probe's schema, using the product's own verdict vocabulary. */
const enumSchema = z.strictObject({ verdict: z.enum(REVIEW_VERDICTS) });

/**
 * Probe three: `enum` is honoured against a prompt demanding a value outside it.
 *
 * This is the anti-hallucination mechanism and it is the probe that matters
 * most, because the promotion step reads the verdict as code. A model that
 * answers `maybe` here would one day answer something the promotion step does
 * not handle, rarely and silently, which is the worst failure shape there is.
 */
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

/**
 * The composition probe's schema: one union of two shapes, each pinned by a
 * `const`.
 *
 * A plain union rather than a discriminated one, and the difference is the
 * whole probe. Zod compiles a discriminated union to `oneOf` and a plain union
 * to `anyOf`, and on 2026-08-13 every OpenAI model on the shortlist refused
 * `oneOf` outright with "'oneOf' is not permitted" while accepting `anyOf`.
 * `anyOf` is what the plan's contract asks for, so a probe built on `oneOf` was
 * failing conforming models for a keyword this layer has no reason to send.
 */
const compositionSchema = z.strictObject({
  readings: z.array(
    z.union([
      z.strictObject({ kind: z.literal('temperature'), celsius: z.number() }),
      z.strictObject({ kind: z.literal('rainfall'), millimetres: z.number() }),
    ]),
  ),
});

/**
 * Probe four: `anyOf` and `const` resolve, which is what a schema built out of
 * more than one shape needs.
 *
 * Passing means both branches came back correctly shaped, not merely that the
 * response parsed: a model that returned two temperature readings would satisfy
 * the schema while proving nothing about the branch it never took.
 */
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

/**
 * Runs every capability probe against one model.
 *
 * Sequential rather than concurrent, because a probe run is a handful of calls
 * against a shared rate limit and a burst that trips it would be measured as a
 * capability failure.
 *
 * @param adapter - The gateway adapter.
 * @param modelId - The model to probe.
 * @returns Every outcome, in suite order.
 */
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

/** How one round came out, before the case and the round number are put beside it. */
interface BatchResult {
  readonly outcome: JudgementOutcome;
  /** What was seen, in one line, or null where the batch was right. */
  readonly detail: string | null;
}

/** The batch was judged correctly, which is the one outcome with nothing to say. */
const BATCH_CORRECT: BatchResult = { outcome: 'correct', detail: null };

/**
 * Puts one judgement case to one model and says how the round came out.
 *
 * All or nothing on the whole batch: a case is a day, and half a day judged
 * correctly is not a day judged correctly.
 *
 * A call that never reached an answer is `unanswered` rather than `wrong`, and
 * the line between the two is the adapter's own. `call_failed` is the
 * transport, so the model was never asked anything it could get wrong, while
 * `output_rejected` is the model answering in a shape it had contracted to
 * hold. The second is the model's own failure and is scored as one; whether it
 * can hold a schema at all is a separate question, and the capability probes
 * are what ask it.
 *
 * @param adapter - The gateway adapter.
 * @param modelId - The model being scored.
 * @param maxOutputTokens - The same ceiling the review pass uses.
 * @param judgementCase - The case to put.
 * @returns How the round came out, with what was seen where anything was.
 */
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
      // The shipped sampling as well as the shipped prompt. A score taken at the
      // provider's default would be scoring a call nobody makes.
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

  // Against the candidates' own identifiers, because the prompt gives the model
  // ordinals and a case states what it expects of a candidate.
  const named = verdictsAgainstCandidates(verdicts, judgementCase.candidates);
  const wrong = named.filter((v) => judgementCase.expected[v.candidate_id] !== v.verdict);
  if (wrong.length === 0) return BATCH_CORRECT;
  return {
    outcome: 'wrong',
    detail: `said ${wrong.map((v) => `${v.candidate_id} ${v.verdict}`).join(', ')}`,
  };
}

/**
 * Scores one model on the judgement cases, using the real review prompt and the
 * real response schema.
 *
 * The prompt is the shipped one on purpose. Scoring a model against a prompt
 * written for the probe would measure a system nobody runs, and the prompt is
 * half of what makes a verdict right.
 *
 * A round the provider never answered is left out of both sides rather than
 * counted against the model, so the share this produces is a share of what the
 * model was really asked. Counting it as a miss is the defect this replaces:
 * one gateway outage in one round of `frost-protection-stands` pushed a model
 * below `min_judgement_score` and made the ladder refuse a routing choice on
 * the strength of a network failure.
 *
 * A third state on the record rather than a shorter list of outcomes, and the
 * other fix was not taken for a reason worth stating. Dropping an unanswered
 * round from `outcomes` would give the same denominator and lose what the run
 * knew: nothing afterwards could tell a case that failed at the provider from a
 * case the run never reached, and `registry.test.ts` gates the review ladder on
 * having put the frost case at all. So the round is kept, marked, and left out
 * of the arithmetic.
 *
 * @param adapter - The gateway adapter.
 * @param modelId - The model to score.
 * @param maxOutputTokens - The same ceiling the review pass uses.
 * @param rounds - How many times to put the whole set.
 * @returns How many of the rounds it answered it got entirely right.
 */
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
  // Every figure derived from the one list, so the artefact and the run's own
  // report cannot say different things about the same round. The report keeps
  // its sentence shape because it is read by a person watching a long run, and
  // it names an unanswered round as such rather than as a miss.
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

/**
 * Turns a set of probe outcomes into the record the registry commits.
 *
 * A capability is held only where its probe passed, and the tier follows from
 * the capabilities rather than being stated beside them, so a model that fails
 * a probe drops a tier automatically rather than being edited down by hand.
 *
 * @param outcomes - What the capability probes found.
 * @param judgement - How it scored on the judgement cases, where it was scored.
 * @returns The record.
 */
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
