import { describe, expect, it } from 'vitest';

import {
  NO_ENGINE_ADDRESS,
  NO_SESSION,
  askToDeleteTheIdentity,
  type SendCall,
} from './identity-call';

/**
 * The one call the phone makes to the engine, and the answers it can come back
 * with.
 *
 * Every branch here was unreachable by any test until 3 September 2026, because
 * the call lived inside `post-removal.ts` and that file reaches the manifest,
 * the Supabase client and Play Services at import. The branch the captain met is
 * the first one below.
 */

const ENGINE = 'https://trellis-engine.tedsimonian.dev';
const TOKEN = 'a-session';

/** A send that records what it was asked for and answers what it is told to. */
function sendAnswering(
  status: number,
  body: string,
  sent: string[] = [],
): { readonly send: SendCall; readonly sent: string[] } {
  return {
    sent,
    send: (request) => {
      sent.push(`${request.method} ${request.url} ${request.headers['authorization'] ?? ''}`);
      return Promise.resolve({ status, text: () => Promise.resolve(body) });
    },
  };
}

/** A send that fails the test if anything reaches it. */
const NOTHING_IS_SENT: SendCall = () => {
  throw new Error('A request left the phone.');
};

describe('a build that carries no engine address', () => {
  it('says so without sending anything', async () => {
    const answer = await askToDeleteTheIdentity(NOTHING_IS_SENT, undefined, TOKEN);
    expect(answer).toStrictEqual({ error: { message: NO_ENGINE_ADDRESS } });
  });
});

describe('a phone with no session', () => {
  it('says so without sending anything', async () => {
    const answer = await askToDeleteTheIdentity(NOTHING_IS_SENT, ENGINE, undefined);
    expect(answer).toStrictEqual({ error: { message: NO_SESSION } });
  });
});

describe('the request', () => {
  it("carries the session as the bearer and names the engine's own route", async () => {
    const { send, sent } = sendAnswering(200, '{"deleted":true}');
    await askToDeleteTheIdentity(send, `${ENGINE}//`, TOKEN);
    expect(sent).toStrictEqual([`DELETE ${ENGINE}/api/identity Bearer ${TOKEN}`]);
  });
});

describe('what the engine said', () => {
  it('answers nothing where the identity has gone', async () => {
    const { send } = sendAnswering(200, '{"deleted":true}');
    expect(await askToDeleteTheIdentity(send, ENGINE, TOKEN)).toStrictEqual({ error: null });
  });

  it("carries the engine's own reason where it refused", async () => {
    const { send } = sendAnswering(409, '{"deleted":false,"reason":"The account is still here."}');
    expect(await askToDeleteTheIdentity(send, ENGINE, TOKEN)).toStrictEqual({
      error: { message: 'The account is still here.' },
    });
  });

  it('names the status where the answer was not the shape either end declares', async () => {
    const { send } = sendAnswering(502, '<html>Bad gateway</html>');
    expect(await askToDeleteTheIdentity(send, ENGINE, TOKEN)).toStrictEqual({
      error: { message: 'The engine answered 502.' },
    });
  });
});
