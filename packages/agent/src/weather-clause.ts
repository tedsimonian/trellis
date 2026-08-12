import { ok } from '@trellis/domain';
import { findFolkMeasure, findHardcodedUnit } from '@trellis/crop-schema/pure';

import type { ModelAdapter } from './adapters/gateway.js';
import type { ModelRegistry } from './load.js';
import { beginPass, failedOutcome } from './pass.js';
import type {
  AgentOutcome,
  AgentPurposeId,
  WeatherClauseRequest,
  WeatherClauseWriter,
} from './ports.js';
import { WEATHER_CLAUSE_SYSTEM_PROMPT, weatherClausePrompt } from './prompt.js';
import { NO_USAGE, runRecord } from './usage.js';

/** The job this module is, and the only key its call site names. */
const PURPOSE: AgentPurposeId = 'synthesis.weather_clause';

/**
 * How many output tokens one clause may spend.
 *
 * One sentence is a few dozen tokens. The rest is headroom for a reasoning
 * model, which spends this budget before it writes anything: a ceiling sized
 * for the sentence alone returns an empty string and a full reasoning block,
 * measured against `openai/gpt-5-nano` on 2026-08-13.
 */
export const CLAUSE_MAX_OUTPUT_TOKENS = 2_000;

/** A slot name as a template writes it. */
const SLOT_PATTERN = /\{([a-z_]+)\}/gu;

/**
 * A run of digits anywhere in the clause.
 *
 * A figure the model typed is a figure nothing validated, which is the one
 * thing this product never ships. Every number in a clause has to arrive as a
 * slot, so any digit outside a slot name is a rejection rather than a warning.
 */
const DIGIT_PATTERN = /\d/u;

/**
 * Everything wrong with a model-written clause, or nothing.
 *
 * Five checks, and each one is the same rule the rest of the product is already
 * held to, applied to the one sentence a model is allowed to write.
 *
 * The claim check is the first two together: a slot the request did not offer
 * is a value nothing validated, and a digit typed straight into the sentence is
 * a figure nothing validated. Amendments A5 and A6 are the next two, run
 * through the same vocabulary files the crop records and the template catalogue
 * are gated by, so a model cannot say what a curator may not. The length check
 * runs last and against the filled sentence, because the cap is on what the
 * gardener reads and a slot is shorter than the figure it becomes.
 *
 * @param clause - What the model wrote, as a template with slots in it.
 * @param request - What it was allowed to say.
 * @returns The reason it is refused, or null when it may be used.
 */
export function clauseRejection(clause: string, request: WeatherClauseRequest): string | null {
  const trimmed = clause.trim();
  if (trimmed.length === 0) return 'the clause is empty';

  const filled = trimmed.replace(SLOT_PATTERN, (match, name: string) => {
    const value = request.available_slots[name];
    return value ?? match;
  });
  const structural = structuralRejection(trimmed, filled, request);
  if (structural !== null) return structural;

  const folk = findFolkMeasure(trimmed);
  if (folk !== null) return `the clause says "${folk}", which is a folk measure`;
  const unit = findHardcodedUnit(trimmed);
  if (unit !== null) return `the clause names the unit "${unit}" rather than leaving it to a slot`;
  return null;
}

/** The slot names a clause writes, in the order it writes them. */
function slotNames(clause: string): readonly string[] {
  return [...clause.matchAll(SLOT_PATTERN)].map((match) => match[1] ?? '');
}

/**
 * The half of the check that is about slots, digits and length.
 *
 * Split from the prose vocabulary half so that neither function carries more
 * branches than the complexity gate allows, and because the two halves fail for
 * genuinely different reasons: this one says the clause claims something
 * nothing checked, and the other says it phrases something in a way the design
 * system forbids.
 */
function structuralRejection(
  clause: string,
  filled: string,
  request: WeatherClauseRequest,
): string | null {
  for (const name of slotNames(clause)) {
    if (!(name in request.available_slots)) {
      return `the clause names {${name}}, which is not a slot it was given`;
    }
  }
  const withoutSlots = clause.replace(SLOT_PATTERN, '');
  if (DIGIT_PATTERN.test(withoutSlots))
    return 'the clause writes a figure of its own instead of using a slot';
  if (filled.length > request.max_chars) {
    return `the clause reads as ${String(filled.length)} characters against a cap of ${String(request.max_chars)}`;
  }
  return null;
}

/** What a clause writer needs to run. */
export interface ClauseWriterDependencies {
  readonly registry: ModelRegistry;
  readonly adapter: ModelAdapter;
  /** Reads the instant a run started and finished. Injected, never read here. */
  readonly now: () => Date;
}

/**
 * The connective weather clause.
 *
 * Never throws for a model-side failure, and never returns a clause it has not
 * checked. The caller substitutes the template's own deterministic fallback on
 * failure, which is why a refused clause costs flatter copy rather than a
 * missing task.
 *
 * @param dependencies - The registry, the adapter and the clock.
 * @returns A writer bound to them.
 */
export function createWeatherClauseWriter(
  dependencies: ClauseWriterDependencies,
): WeatherClauseWriter {
  return {
    async write(request): Promise<AgentOutcome<string>> {
      const pass = beginPass<string>(dependencies.registry, PURPOSE, dependencies.now);
      if (!pass.started) return pass.outcome;
      const { startedAt, decision } = pass;

      const answer = await dependencies.adapter.text({
        modelId: decision.model.modelId,
        system: WEATHER_CLAUSE_SYSTEM_PROMPT,
        prompt: weatherClausePrompt(request),
        maxOutputTokens: CLAUSE_MAX_OUTPUT_TOKENS,
      });

      const finish = (degradedReason: string | null, usage = NO_USAGE) =>
        runRecord({
          purpose: PURPOSE,
          model: decision.model,
          tier: decision.tier,
          usage,
          verdictCounts: null,
          degradedReason,
          startedAt,
          finishedAt: dependencies.now(),
        });

      if (!answer.ok) {
        const { kind, reason } = answer.error;
        return failedOutcome(kind, reason, decision.model.modelId, finish(reason));
      }

      const clause = answer.value.value.trim();
      const rejection = clauseRejection(clause, request);
      if (rejection !== null) {
        const run = finish(rejection, answer.value.usage);
        return failedOutcome('output_rejected', rejection, decision.model.modelId, run);
      }

      return { result: ok(clause), run: finish(null, answer.value.usage) };
    },
  };
}
