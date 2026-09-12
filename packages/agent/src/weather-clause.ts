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

/** The job this module is, and the only key its call site names. */
const PURPOSE: AgentPurposeId = 'synthesis.weather_clause';

/**
 * How many output tokens one clause may spend.
 *
 * The answer itself is a single digit now that the job is choosing rather than
 * writing, and the budget is unchanged anyway, because what it was ever sized
 * for is the reasoning a model spends before it writes anything at all: a
 * ceiling sized for the answer alone returns an empty string and a full
 * reasoning block, measured against `openai/gpt-5-nano` on 2026-08-13.
 */
export const CLAUSE_MAX_OUTPUT_TOKENS = 2_000;

/**
 * How much sampling variety a choice between fixed sentences is allowed, which
 * is none.
 *
 * The same pinning the review call carries, for the reason written on
 * `REVIEW_TEMPERATURE`: the product may never give two different answers to two
 * identical mornings. Left at the provider's own default this was the one call
 * in the product that was not pinned, and the sentence at the top of a job could
 * differ between two runs over the same garden and the same forecast. Zero
 * because the answer is meant to be a function of the job and the weather and
 * nothing else.
 *
 * Zero is not a promise of determinism from any provider, which is why the
 * answer space is a short numbered list rather than a sentence: the worst a
 * varying answer can now reach is a different true sentence, where before it
 * reached different prose.
 */
export const CLAUSE_TEMPERATURE = 0;

/** A slot name as a template writes it. */
const SLOT_PATTERN = /\{([a-z_]+)\}/gu;

/** A run of digits, anywhere in a string. */
const DIGIT_RUN_PATTERN = /\d+/gu;

/**
 * A run of digits anywhere in the clause.
 *
 * A figure the model typed is a figure nothing validated, which is the one
 * thing this product never ships. Every number in a clause has to arrive as a
 * slot, so any digit outside a slot name is a rejection rather than a warning.
 */
const DIGIT_PATTERN = /\d/u;

/**
 * How many offered clauses it takes before a choice is worth paying for.
 *
 * Two, because one is not a choice. `clauseChoice` can only ever hand back
 * `offered[0]`, and `offered[0]` is the template's own curated fallback, which
 * is the sentence `clauseSlots` writes when no call is made at all. So a
 * one-item list buys a model call, a billed round trip and an `agent_runs` row
 * for an answer that was settled before the request was built, and
 * `agent_runs` is the whole cost model.
 *
 * It was one until the engine started gating what it offers on the stretch the
 * forecast reached, the run of days that stretch really has, the place and the
 * job. Those four gates are what made the one-item list common rather than
 * rare, so the floor moved with them.
 *
 * **The engine reads this floor before it asks**, in `clauseFor`, where the
 * offer is already built and nothing else is needed to decide. The check below
 * is the defensive half of the same invariant, for a caller that did not ask
 * first, and it is exported so there is one number rather than two.
 *
 * Reaching it degrades rather than fails: no model is routed and none is
 * called, so the row names no provider and no model, the way
 * `degradedRunRecord` records any pass that never reached one. Naming the model
 * the router would have picked would put a call in the operator's report that
 * nobody made, and `agent_runs` is the whole cost model.
 */
export const FEWEST_OFFERED_CLAUSES = 2;

/**
 * The vocabulary of where this product gets its information.
 *
 * No sentence a gardener reads may describe that, and the connective clause is
 * the one sentence on a card a model has any say over, so the rule is
 * arithmetic rather than something a careful author remembers.
 *
 * It reads as an invariant on this product's own catalogue, the way the folk
 * measure and hardcoded unit checks beside it do, because the model chooses a
 * sentence rather than writing one: a statement added to `WEATHER_STATEMENTS`
 * or a template fallback that named the models behind a figure would be refused
 * here rather than reach a card.
 *
 * **The bar for an entry is that the word cannot be about a garden at all.**
 * `forecast`, `weather`, `rain` and `frost` are what a weather clause is for and
 * are deliberately absent, and so is `aggregate`, which names a growing medium
 * as readily as it names a reading. What is left is the plumbing: the models
 * behind a figure, the service they come from, and a row of our own series.
 *
 * Matched on whole words, so `api` inside `rapidly` and `model` inside a longer
 * word are not refusals, and matched against the clause as the catalogue writes
 * it rather than against the filled sentence, because every slot value is a
 * figure the engine already validated.
 */
const SOURCING_PATTERN =
  /\b(models?|open[- ]meteo|ensemble|forecast row|data source|weather service)\b/u;

/**
 * Everything wrong with a clause, or nothing.
 *
 * Six checks, and each one is the same rule the rest of the product is already
 * held to, applied to the one sentence a model has any say over.
 *
 * **What they are not is a check on whether the sentence is true**, and that is
 * why they are no longer the only thing standing between a model and a
 * gardener. Every one of them is a check on form: a clause reading "the ground
 * has stayed dry for a week" passes all six on a week the forecast recorded
 * rain, because it carries no slot it was not given, no digit, no folk measure,
 * no unit and no word naming our sourcing, and it reads well under the cap.
 * Truth is closed by the answer space instead: `clauseChoice` admits nothing
 * but a number naming one of the sentences the engine wrote and proved, so
 * these six now guard this product's own catalogue rather than a model's prose.
 *
 * The claim check is the first two together: a slot the request did not offer
 * is a value nothing validated, and a digit typed straight into the sentence is
 * a figure nothing validated. The length check runs with them and against the
 * filled sentence, because the cap is on what the gardener reads and a slot is
 * shorter than the figure it becomes.
 *
 * The prose half is amendments A5 and A6 and the sourcing rule, the first two
 * run through the same vocabulary files the crop records and the template
 * catalogue are gated by, so a model cannot say what a curator may not.
 *
 * @param clause - The chosen sentence, as a template with slots in it.
 * @param request - What the job offered.
 * @returns The reason it is refused, or null when it may be used.
 */
export function clauseRejection(clause: string, request: WeatherClauseRequest): string | null {
  const trimmed = clause.trim();
  if (trimmed.length === 0) return 'the clause is empty';

  const filled = trimmed.replace(SLOT_PATTERN, (match, name: string) => {
    const value = request.available_slots[name];
    return value ?? match;
  });
  return structuralRejection(trimmed, filled, request) ?? proseRejection(trimmed);
}

/**
 * The half of the check that is about the words rather than about the claim.
 *
 * Split from the structural half so that neither function carries more branches
 * than the complexity gate allows, and because the two halves fail for
 * genuinely different reasons: the other one says the clause claims something
 * nothing checked, and this one says it phrases something the product does not
 * say out loud.
 */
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
 * nothing checked, and the other says it phrases something the design system or
 * this product's own rule about sourcing forbids.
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

/**
 * Which offered clause the answer names, or why it names none.
 *
 * **This is the gate that makes the whole job deterministic in what it can
 * assert.** The model is offered a numbered list of sentences the engine has
 * already proven against the forecast, and the only answer this reads is a
 * number pointing at one of them. Prose is not a wrong choice here, it is not a
 * choice at all: a sentence the model wrote itself names no number and is
 * refused whatever it says, so the false claim a form check could never see can
 * no longer be expressed.
 *
 * A reply naming exactly one number is read as that number, whatever
 * punctuation or stray word surrounds it, because a small model asked for a
 * bare digit answers "2." often enough to matter and there is nothing ambiguous
 * about it. A reply naming none, or naming two, is refused rather than guessed
 * at: the caller falls back to the template's own curated sentence, which is
 * the sentence that ships today, so a refusal costs flatter copy and never a
 * missing task.
 *
 * The number is read back through `clauseOrdinal`, which is what the prompt
 * wrote the list with, so the counting exists once rather than twice.
 *
 * @param answer - What the model said.
 * @param offered - The clauses it was offered, in the order the prompt numbered them.
 * @returns The chosen clause, or the reason the answer named none.
 */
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
 * failure, which is why a refused answer costs flatter copy rather than a
 * missing task.
 *
 * The model chooses one of the sentences the caller offered and writes none of
 * its own, so the sentence this hands back is always one this product wrote.
 * The check after the choice is an invariant on that catalogue rather than a
 * filter on a model: it is the one place this module's promise is stated, and
 * a committed sentence that broke a rule would fail it here rather than reach a
 * gardener.
 *
 * @param dependencies - The registry, the adapter and the clock.
 * @returns A writer bound to them.
 */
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
