import process from 'node:process';

import { readRepositoryEnvFile } from '@trellis/config';
import { err, ok, type Result } from '@trellis/domain';
import {
  createGateway,
  generateText,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  TypeValidationError,
} from 'ai';
import type { z } from 'zod';

import type { CallUsage } from '../usage.js';

/**
 * The one credential this product uses to reach a model, and the one route.
 *
 * Every model reaches Trellis through the Vercel AI Gateway. There is no
 * per-provider key and no direct-provider path, which supersedes plan section
 * 8.3's second door: the gateway advertises automatic cross-provider retry and
 * the live routing metadata for a Claude call names three providers it can fall
 * back to, so a provider outage is already covered one layer down. What stays
 * concentrated is Vercel itself, and the captain accepted that on 2026-08-13.
 */
const API_KEY_NAME = 'AI_GATEWAY_API_KEY';

/**
 * Where the OpenAI-compatible listing answers.
 *
 * The AI SDK's own provider talks to a different path on the same host and its
 * `getAvailableModels` reports a price but not a context window, and the
 * context window is half of what a routing decision is made on. So the
 * catalogue pull reads this endpoint directly. It is the only request in this
 * package that the SDK does not make.
 */
const LISTING_URL = 'https://ai-gateway.vercel.sh/v1/models';

/**
 * How long a single model call may take before it is abandoned.
 *
 * The same bound `@trellis/config` puts on a weather request, for the same
 * reason: an unbounded fetch against a service is how a scheduled pass turns
 * into a hang with no output. Generous rather than tight, because both purposes
 * are batch work with nobody waiting on a token and a slow answer still beats a
 * degradation.
 */
const REQUEST_TIMEOUT_MS = 120_000;

/** Why a call did not produce an answer. */
export type AdapterFailureKind = 'call_failed' | 'output_rejected';

/** A call that did not produce an answer, as a value rather than a throw. */
export interface AdapterFailure {
  readonly kind: AdapterFailureKind;
  readonly reason: string;
}

/** A call that did. */
export interface ModelAnswer<TValue> {
  readonly value: TValue;
  readonly usage: CallUsage;
  /**
   * Which provider the gateway actually served this from.
   *
   * Worth recording because the gateway may answer a Claude call from Anthropic,
   * Bedrock or Vertex, and "the model on this platform supports it" is the only
   * complete statement about a capability.
   */
  readonly resolvedProvider: string | null;
}

/** The model listing, with the endpoint recorded beside it so nothing restates it. */
export interface ModelListing {
  readonly source: string;
  readonly body: unknown;
}

/** What a call asks for, whichever shape the answer takes. */
export interface ModelRequest {
  readonly modelId: string;
  /** The instruction. Never carries user-written content: see `prompt.ts`. */
  readonly system: string;
  /** The data. User-written content is delimited inside it and labelled as data. */
  readonly prompt: string;
  /**
   * The ceiling on the answer.
   *
   * Always set, because a reasoning model spends this budget on reasoning
   * before it writes anything: `openai/gpt-5-nano` asked for 40 tokens on
   * 2026-08-13 returned an empty string and a full reasoning block. A ceiling
   * chosen for the answer alone silently produces no answer at all.
   */
  readonly maxOutputTokens: number;
  /**
   * How much sampling variety the answer may have, where the caller has a view.
   *
   * Absent leaves the provider's own default, and no call site leaves it absent
   * any more. Both purposes answer a question the garden and the forecast
   * settle between them, so both pin nought: see `REVIEW_TEMPERATURE` for the
   * veto-only gate, which has to be replayable before a verdict can be argued
   * with, and `CLAUSE_TEMPERATURE` for the choice between fixed sentences,
   * which owes two identical mornings one answer. The field stays optional
   * because it is the transport's contract rather than this product's, and a
   * caller with no view is a thing the interface should be able to express.
   */
  readonly temperature?: number;
}

/**
 * The narrow interface every call site above this file uses.
 *
 * This is the seam the plan's rule is drawn on: `packages/agent/src/adapters` is
 * the only directory allowed to import a provider SDK, enforced by ESLint
 * rather than intended, and nothing above it names a transport.
 */
export interface ModelAdapter {
  text(request: ModelRequest): Promise<Result<ModelAnswer<string>, AdapterFailure>>;
  object<TValue>(
    request: ModelRequest,
    schema: z.ZodType<TValue>,
  ): Promise<Result<ModelAnswer<TValue>, AdapterFailure>>;
  /** The raw listing and the endpoint it came from, for the catalogue pull. */
  listModels(): Promise<ModelListing>;
}

/**
 * The gateway credential, from the real environment or from the repository's file.
 *
 * @returns The key.
 * @throws {Error} When it is absent, because a layer with no credential has
 *   nothing to degrade to and should say so at startup rather than at the first
 *   pass.
 */
export function gatewayApiKey(): string {
  const key = process.env[API_KEY_NAME] ?? readRepositoryEnvFile()[API_KEY_NAME];
  if (key === undefined || key.length === 0) {
    throw new Error(
      `${API_KEY_NAME} is not set. It is the single credential for every model this product calls; there is no per-provider fallback.`,
    );
  }
  return key;
}

/** The usage block, in this package's own shape. */
function usageFrom(usage: {
  inputTokens?: number | undefined;
  outputTokens?: number | undefined;
  inputTokenDetails?: { cacheReadTokens?: number | undefined } | undefined;
}): CallUsage {
  return {
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    cacheReadTokens: usage.inputTokenDetails?.cacheReadTokens,
  };
}

/** The shape of the one field this package reads out of the gateway's own metadata. */
interface GatewayRoutingMetadata {
  readonly gateway?: { readonly routing?: { readonly resolvedProvider?: unknown } };
}

/**
 * The sampling setting, as a fragment of a call rather than a value.
 *
 * A fragment because the SDK's own options are exact: passing `temperature:
 * undefined` is not the same as passing nothing, and only passing nothing
 * leaves the provider's own default in place.
 */
function samplingFor(
  request: ModelRequest,
): { readonly temperature: number } | Record<never, never> {
  return request.temperature === undefined ? {} : { temperature: request.temperature };
}

/** Which provider the gateway resolved the call to, where it said. */
function resolvedProviderFrom(metadata: unknown): string | null {
  const resolved = (metadata as GatewayRoutingMetadata | undefined)?.gateway?.routing
    ?.resolvedProvider;
  return typeof resolved === 'string' ? resolved : null;
}

/**
 * Terminal colour codes, as a provider SDK writes them into an error message.
 *
 * The gateway's own unauthenticated message arrives bold, red and underlined,
 * and the reason on a failure is stored in `agent_runs.degraded_reason` and
 * quoted to an operator. An escape sequence in a database column is noise
 * everywhere it is later read, so it comes off at the boundary that turns a
 * thrown error into a stated one.
 */
// eslint-disable-next-line no-control-regex -- The escape character is the pattern.
const ANSI_ESCAPES = /\u001B\[[0-9;]*m/g;

/**
 * The three ways a model can fail its own contract rather than fail to be reached.
 *
 * `NoOutputGeneratedError` is the one that reads as a transport failure and is
 * not. The SDK throws it from the `output` getter when a call came back with
 * nothing on it, so the request was made, answered and billed, and what is
 * missing is the model's own half. This product has watched exactly that
 * happen: `openai/gpt-5-nano` returned an empty clause on every one of three
 * weather-clause requests on 2026-08-13, because a reasoning model spends the
 * output budget on reasoning before it writes anything.
 *
 * It was harmless while both kinds scored alike, and suite 4 made the line load
 * bearing, so it is drawn correctly here rather than left as it was. Counting
 * an empty answer as an outage is the same defect as counting an outage as a
 * wrong answer, in the direction that flatters the model: it takes the round
 * out of the denominator and lifts a score the model did not earn.
 */
function answeredItsOwnContractBadly(error: unknown): boolean {
  return (
    NoObjectGeneratedError.isInstance(error) ||
    NoOutputGeneratedError.isInstance(error) ||
    TypeValidationError.isInstance(error)
  );
}

/**
 * Turns a thrown error into a stated failure.
 *
 * The distinction the two kinds draw is the one the caller acts on. A transport
 * failure may be worth a different model; an answer that did not satisfy the
 * schema is the model failing its own contract, and it is what drops a model a
 * tier when the probe suite sees it and what the judgement scorer counts as a
 * wrong answer rather than as a round nobody was asked.
 */
function failureFrom(error: unknown): AdapterFailure {
  const message = error instanceof Error ? error.message : String(error);
  const reason = message.replaceAll(ANSI_ESCAPES, '').trim();
  return {
    kind: answeredItsOwnContractBadly(error) ? 'output_rejected' : 'call_failed',
    reason,
  };
}

/**
 * Builds the one adapter this product has.
 *
 * @param apiKey - The gateway credential. Defaults to the repository's own.
 * @returns The adapter.
 */
export function createGatewayAdapter(apiKey: string = gatewayApiKey()): ModelAdapter {
  const gateway = createGateway({ apiKey });

  return {
    async text(request) {
      try {
        const answer = await generateText({
          model: gateway(request.modelId),
          system: request.system,
          prompt: request.prompt,
          maxOutputTokens: request.maxOutputTokens,
          ...samplingFor(request),
          abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        return ok({
          value: answer.text,
          usage: usageFrom(answer.usage),
          resolvedProvider: resolvedProviderFrom(answer.finalStep.providerMetadata),
        });
      } catch (error) {
        return err(failureFrom(error));
      }
    },

    async object(request, schema) {
      try {
        const answer = await generateText({
          model: gateway(request.modelId),
          system: request.system,
          prompt: request.prompt,
          maxOutputTokens: request.maxOutputTokens,
          ...samplingFor(request),
          output: Output.object({ schema }),
          abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        return ok({
          value: answer.output,
          usage: usageFrom(answer.usage),
          resolvedProvider: resolvedProviderFrom(answer.finalStep.providerMetadata),
        });
      } catch (error) {
        return err(failureFrom(error));
      }
    },

    async listModels() {
      const response = await fetch(LISTING_URL, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`${LISTING_URL} answered ${String(response.status)}.`);
      }
      return { source: LISTING_URL, body: await response.json() };
    },
  };
}
