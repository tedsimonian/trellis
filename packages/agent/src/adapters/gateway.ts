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

/** The Vercel AI Gateway retries a call across providers itself, so this product keeps no per-provider key. */
const API_KEY_NAME = 'AI_GATEWAY_API_KEY';

/** The AI SDK's own `getAvailableModels` reports a price but not a context window, so the catalogue pull reads this endpoint directly. */
const LISTING_URL = 'https://ai-gateway.vercel.sh/v1/models';

const REQUEST_TIMEOUT_MS = 120_000;

export type AdapterFailureKind = 'call_failed' | 'output_rejected';

export interface AdapterFailure {
  readonly kind: AdapterFailureKind;
  readonly reason: string;
}

export interface ModelAnswer<TValue> {
  readonly value: TValue;
  readonly usage: CallUsage;
  /** The gateway may serve one model id from Anthropic, Bedrock or Vertex, so the id does not say who answered. */
  readonly resolvedProvider: string | null;
}

export interface ModelListing {
  readonly source: string;
  readonly body: unknown;
}

export interface ModelRequest {
  readonly modelId: string;
  readonly system: string;
  readonly prompt: string;
  /** A reasoning model spends this budget on reasoning before it writes, so a ceiling sized for the answer alone returns nothing. */
  readonly maxOutputTokens: number;
  readonly temperature?: number;
}

export interface ModelAdapter {
  text(request: ModelRequest): Promise<Result<ModelAnswer<string>, AdapterFailure>>;
  object<TValue>(
    request: ModelRequest,
    schema: z.ZodType<TValue>,
  ): Promise<Result<ModelAnswer<TValue>, AdapterFailure>>;
  listModels(): Promise<ModelListing>;
}

export function gatewayApiKey(): string {
  const key = process.env[API_KEY_NAME] ?? readRepositoryEnvFile()[API_KEY_NAME];
  if (key === undefined || key.length === 0) {
    throw new Error(
      `${API_KEY_NAME} is not set. It is the single credential for every model this product calls; there is no per-provider fallback.`,
    );
  }
  return key;
}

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

interface GatewayRoutingMetadata {
  readonly gateway?: { readonly routing?: { readonly resolvedProvider?: unknown } };
}

/** The SDK reads `temperature: undefined` as a setting, and only passing nothing at all leaves the provider's own default. */
function samplingFor(
  request: ModelRequest,
): { readonly temperature: number } | Record<never, never> {
  return request.temperature === undefined ? {} : { temperature: request.temperature };
}

function resolvedProviderFrom(metadata: unknown): string | null {
  const resolved = (metadata as GatewayRoutingMetadata | undefined)?.gateway?.routing
    ?.resolvedProvider;
  return typeof resolved === 'string' ? resolved : null;
}

/** The gateway writes terminal colour codes into its own error messages, and the reason is stored and quoted to an operator. */
// eslint-disable-next-line no-control-regex -- The escape character is the pattern.
const ANSI_ESCAPES = /\u001B\[[0-9;]*m/g;

/** The SDK throws `NoOutputGeneratedError` for a call that was made, answered and billed but carried nothing, which is the model's failure and not the transport's. */
function answeredItsOwnContractBadly(error: unknown): boolean {
  return (
    NoObjectGeneratedError.isInstance(error) ||
    NoOutputGeneratedError.isInstance(error) ||
    TypeValidationError.isInstance(error)
  );
}

function failureFrom(error: unknown): AdapterFailure {
  const message = error instanceof Error ? error.message : String(error);
  const reason = message.replaceAll(ANSI_ESCAPES, '').trim();
  return {
    kind: answeredItsOwnContractBadly(error) ? 'output_rejected' : 'call_failed',
    reason,
  };
}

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
