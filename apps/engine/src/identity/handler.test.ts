import { err, identityAnswerSchema, ok, IDENTITY_METHOD } from '@trellis/domain';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it, vi } from 'vitest';

import { identityRoute } from './handler.js';
import { ACCOUNT_STILL_HERE, type IdentityRemovalSteps } from './remove.js';

/**
 * The route, which is the only place a refusal becomes a status.
 *
 * `remove.test.ts` proves what is decided. This proves that each answer reaches
 * the phone in the shape `packages/domain/src/identity.ts` declares, because a
 * body neither end can read is a deletion nobody can report on.
 */

/** The identity the session names in these cases. */
const CALLER = '22222222-2222-4222-8222-222222222222';

/** A request carrying a session, as the phone sends one. */
const SIGNED_IN = { authorization: `Bearer a-good-session` };

/** What one answer looked like on the wire. */
interface Written {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

/**
 * A response that records what was written to it.
 *
 * @returns The recording, and the response to hand the route.
 */
function recorder(): { written: Written; response: ServerResponse } {
  const written: Written = { status: 0, headers: {}, body: null };
  const response = {
    setHeader(name: string, value: string) {
      written.headers[name] = value;
    },
    writeHead(status: number, headers: Record<string, string>) {
      written.status = status;
      Object.assign(written.headers, headers);
      return response;
    },
    end(chunk: string) {
      written.body = JSON.parse(chunk);
      return response;
    },
  };
  return { written, response: response as unknown as ServerResponse };
}

/**
 * A request, with only the two things the route reads.
 *
 * @param method - What was asked for.
 * @param headers - The headers it carried.
 * @returns The request.
 */
function asked(method: string, headers: Record<string, string> = {}): IncomingMessage {
  return { method, headers } as unknown as IncomingMessage;
}

/**
 * The three calls, each answering what a case asks it to.
 *
 * @param over - What to answer instead of a deletion that lands.
 * @returns The steps.
 */
function steps(over: Partial<IdentityRemovalSteps> = {}): IdentityRemovalSteps {
  return {
    readCaller: vi.fn(() => Promise.resolve(ok(CALLER))),
    accountIsStillHere: vi.fn(() => Promise.resolve(ok(false))),
    deleteIdentity: vi.fn(() => Promise.resolve(ok(undefined))),
    ...over,
  };
}

describe('the identity route', () => {
  it('answers a deletion that landed', async () => {
    const { written, response } = recorder();

    await identityRoute(asked(IDENTITY_METHOD, SIGNED_IN), response, steps());

    expect(written.status).toBe(200);
    expect(identityAnswerSchema.parse(written.body)).toEqual({ deleted: true });
  });

  it('answers nothing but a deletion, and says which method it takes', async () => {
    const { written, response } = recorder();

    await identityRoute(asked('POST', SIGNED_IN), response, steps());

    expect(written.status).toBe(405);
    expect(written.headers['allow']).toBe(IDENTITY_METHOD);
    expect(identityAnswerSchema.parse(written.body)).toMatchObject({ deleted: false });
  });

  it('refuses a request that carried no session, without asking the platform anything', async () => {
    const { written, response } = recorder();
    const calls = steps();

    await identityRoute(asked(IDENTITY_METHOD), response, calls);

    expect(written.status).toBe(401);
    expect(calls.readCaller).not.toHaveBeenCalled();
  });

  it('refuses an authorization header that is not a session', async () => {
    const { written, response } = recorder();

    await identityRoute(
      asked(IDENTITY_METHOD, { authorization: 'Basic nonsense' }),
      response,
      steps(),
    );

    expect(written.status).toBe(401);
  });

  it('says the account is still here rather than reporting a deletion', async () => {
    const { written, response } = recorder();
    const calls = steps({ accountIsStillHere: vi.fn(() => Promise.resolve(ok(true))) });

    await identityRoute(asked(IDENTITY_METHOD, SIGNED_IN), response, calls);

    expect(written.status).toBe(409);
    expect(identityAnswerSchema.parse(written.body)).toEqual({
      deleted: false,
      reason: ACCOUNT_STILL_HERE,
    });
    expect(calls.deleteIdentity).not.toHaveBeenCalled();
  });

  it('says so where the product could not be asked', async () => {
    const { written, response } = recorder();
    const calls = steps({ accountIsStillHere: vi.fn(() => Promise.resolve(err('No route.'))) });

    await identityRoute(asked(IDENTITY_METHOD, SIGNED_IN), response, calls);

    expect(written.status).toBe(503);
  });

  it('says so where the platform kept the identity', async () => {
    const { written, response } = recorder();
    const calls = steps({
      deleteIdentity: vi.fn(() => Promise.resolve(err('The platform is down.'))),
    });

    await identityRoute(asked(IDENTITY_METHOD, SIGNED_IN), response, calls);

    expect(written.status).toBe(502);
    expect(identityAnswerSchema.parse(written.body)).toEqual({
      deleted: false,
      reason: 'The platform is down.',
    });
  });

  it('reports a deployment that could not open a client at all, rather than throwing', async () => {
    const { written, response } = recorder();
    const calls = steps({
      readCaller: vi.fn(() => {
        throw new Error('The engine cannot start: SUPABASE_SECRET_KEY is missing.');
      }),
    });

    await identityRoute(asked(IDENTITY_METHOD, SIGNED_IN), response, calls);

    expect(written.status).toBe(503);
    expect(identityAnswerSchema.parse(written.body)).toEqual({
      deleted: false,
      reason: 'The engine cannot start: SUPABASE_SECRET_KEY is missing.',
    });
  });
});
