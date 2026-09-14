import { err, ok, type Result } from '@trellis/domain';
import { findFolkMeasure, findHardcodedUnit } from '@trellis/crop-schema/pure';

import type { ModelAdapter } from './adapters/gateway.js';
import type { ModelRegistry } from './load.js';
import { beginPass, degradedOutcome, failedOutcome } from './pass.js';
import type {
  AgentOutcome,
  AgentPurposeId,
  WeatherClauseRequest,
  WeatherClauseWriter,
} from './ports.js';
import { WEATHER_CLAUSE_SYSTEM_PROMPT, clauseOrdinal, weatherClausePrompt } from './prompt.js';
import { NO_USAGE, runRecord } from './usage.js';

const PURPOSE: AgentPurposeId = 'synthesis.weather_clause';

export const CLAUSE_MAX_OUTPUT_TOKENS = 2_000;

export const CLAUSE_TEMPERATURE = 0;

const SLOT_PATTERN = /\{([a-z_]+)\}/gu;

const DIGIT_RUN_PATTERN = /\d+/gu;

const DIGIT_PATTERN = /\d/u;

export const FEWEST_OFFERED_CLAUSES = 2;

const SOURCING_PATTERN =
  /\b(models?|open[- ]meteo|ensemble|forecast row|data source|weather service)\b/u;

export function clauseRejection(clause: string, request: WeatherClauseRequest): string | null {
  const trimmed = clause.trim();
  if (trimmed.length === 0) return 'the clause is empty';

  const filled = trimmed.replace(SLOT_PATTERN, (match, name: string) => {
    const value = request.available_slots[name];
    return value ?? match;
  });
  return structuralRejection(trimmed, filled, request) ?? proseRejection(trimmed);
}

function proseRejection(clause: string): string | null {
  const folk = findFolkMeasure(clause);
  if (folk !== null) return `the clause says "${folk}", which is a folk measure`;
  const unit = findHardcodedUnit(clause);
  if (unit !== null) return `the clause names the unit "${unit}" rather than leaving it to a slot`;
  const sourcing = SOURCING_PATTERN.exec(clause.toLowerCase())?.[0];
  if (sourcing !== undefined) {
    return `the clause says "${sourcing}", which names where this product gets its information`;
  }
  return null;
}

function slotNames(clause: string): readonly string[] {
  return [...clause.matchAll(SLOT_PATTERN)].map((match) => match[1] ?? '');
}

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

/** A small model asked for a bare digit answers "2." often enough to matter, so a reply naming exactly one number is read as that number. */
export function clauseChoice(answer: string, offered: readonly string[]): Result<string, string> {
  const numbers = answer.match(DIGIT_RUN_PATTERN) ?? [];
  const only = numbers[0];
  if (numbers.length !== 1 || only === undefined) {
    return err(
      `the answer names ${String(numbers.length)} numbers rather than one of the ${String(offered.length)} sentences offered`,
    );
  }
  const byOrdinal = new Map(offered.map((clause, index) => [clauseOrdinal(index), clause]));
  const clause = byOrdinal.get(only);
  if (clause === undefined) {
    return err(`the answer names sentence ${only}, and ${String(offered.length)} were offered`);
  }
  return ok(clause);
}

export interface ClauseWriterDependencies {
  readonly registry: ModelRegistry;
  readonly adapter: ModelAdapter;
  readonly now: () => Date;
}

export function createWeatherClauseWriter(
  dependencies: ClauseWriterDependencies,
): WeatherClauseWriter {
  return {
    async write(request): Promise<AgentOutcome<string>> {
      if (request.offered_clauses.length < FEWEST_OFFERED_CLAUSES) {
        const startedAt = dependencies.now();
        const reason = `the job offered fewer than ${String(FEWEST_OFFERED_CLAUSES)} sentences, so the answer was settled before the call`;
        return degradedOutcome(PURPOSE, reason, startedAt, dependencies.now());
      }

      const pass = beginPass<string>(dependencies.registry, PURPOSE, dependencies.now);
      if (!pass.started) return pass.outcome;
      const { startedAt, decision } = pass;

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

      const answer = await dependencies.adapter.text({
        modelId: decision.model.modelId,
        system: WEATHER_CLAUSE_SYSTEM_PROMPT,
        prompt: weatherClausePrompt(request),
        maxOutputTokens: CLAUSE_MAX_OUTPUT_TOKENS,
        temperature: CLAUSE_TEMPERATURE,
      });

      if (!answer.ok) {
        const { kind, reason } = answer.error;
        return failedOutcome(kind, reason, decision.model.modelId, finish(reason));
      }

      const choice = clauseChoice(answer.value.value, request.offered_clauses);
      if (!choice.ok) {
        const run = finish(choice.error, answer.value.usage);
        return failedOutcome('output_rejected', choice.error, decision.model.modelId, run);
      }

      const rejection = clauseRejection(choice.value, request);
      if (rejection !== null) {
        const run = finish(rejection, answer.value.usage);
        return failedOutcome('output_rejected', rejection, decision.model.modelId, run);
      }

      return { result: ok(choice.value), run: finish(null, answer.value.usage) };
    },
  };
}
