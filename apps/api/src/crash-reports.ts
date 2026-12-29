import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import type { ApiEnv } from './env.js';
import { API_RELEASE } from './release.js';
import { DatabaseCallFailed } from './rpc.js';
import { framesIn, type CrashFrame } from './stack-frames.js';

const API_SURFACE = 'api';
const REPORT_TIMEOUT_MS = 2_000;
const SYSTEM_CODE = /^[A-Z][A-Z0-9_]*$/;
const NO_DETAIL = 'The message is left out because it can hold personal data.';

const codedSchema = z.object({ code: z.string().regex(SYSTEM_CODE) });
const causedSchema = z.object({ cause: codedSchema });

export interface CrashReports {
  report(error: unknown): Promise<void>;
}

interface CrashTarget {
  readonly envelopeUrl: string;
  readonly publicKey: string;
}

interface CrashEvent {
  readonly event_id: string;
  readonly platform: 'node';
  readonly level: 'error';
  readonly release: string;
  readonly environment: string;
  readonly tags: { readonly surface: string };
  readonly exception: {
    readonly values: readonly {
      readonly type: string;
      readonly value: string;
      readonly stacktrace: { readonly frames: readonly CrashFrame[] };
    }[];
  };
}

/**
 * Builds the crash reporter for the API. A report that cannot be sent is dropped, so Sentry being
 * down never changes what a phone is told.
 */
export function createCrashReports(
  env: Pick<ApiEnv, 'sentryDsn' | 'environment'>,
  send: typeof fetch = fetch,
): CrashReports {
  return {
    report: async (error) => {
      try {
        const target = crashTarget(env.sentryDsn);
        await send(target.envelopeUrl, envelope(target, crashEvent(error, env.environment)));
      } catch {
        return;
      }
    },
  };
}

function crashTarget(dsn: string): CrashTarget {
  const url = new URL(dsn);
  return {
    envelopeUrl: `${url.origin}/api${url.pathname}/envelope/`,
    publicKey: url.username,
  };
}

/**
 * Describes an error without its message, which can quote a request body or a database row. The
 * stack says where it happened.
 */
function crashEvent(error: unknown, environment: string): CrashEvent {
  return {
    event_id: randomUUID().replaceAll('-', ''),
    platform: 'node',
    level: 'error',
    release: API_RELEASE,
    environment,
    tags: { surface: API_SURFACE },
    exception: {
      values: [
        {
          type: error instanceof Error ? error.name : 'NotAnError',
          value: safeDetail(error),
          stacktrace: { frames: framesIn(error) },
        },
      ],
    },
  };
}

function safeDetail(error: unknown): string {
  if (error instanceof DatabaseCallFailed) {
    return `${error.functionName} failed with ${error.code ?? 'no code'}`;
  }
  return systemCodeIn(error) ?? NO_DETAIL;
}

/**
 * Reads a system code such as ECONNREFUSED from an error or from what caused it. Text that is not
 * shaped like a code is left out.
 */
function systemCodeIn(error: unknown): string | undefined {
  return codedSchema.safeParse(error).data?.code ?? causedSchema.safeParse(error).data?.cause.code;
}

function envelope(target: CrashTarget, event: CrashEvent): RequestInit {
  return {
    method: 'POST',
    headers: {
      'content-type': 'application/x-sentry-envelope',
      'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${target.publicKey}, sentry_client=trellis-api/1.0`,
    },
    body: [{ event_id: event.event_id }, { type: 'event' }, event]
      .map((part) => JSON.stringify(part))
      .join('\n'),
    signal: AbortSignal.timeout(REPORT_TIMEOUT_MS),
  };
}
