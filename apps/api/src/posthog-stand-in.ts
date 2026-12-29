import type { IncomingMessage } from 'node:http';
import { buffer } from 'node:stream/consumers';
import { gunzipSync } from 'node:zlib';

import type { PostHogEnv } from './env.js';
import { withLocalServer } from './local-server.js';

export const STAND_IN_FLAG = 'any-flag';

const ONE_FLAG_ON = {
  flags: {
    [STAND_IN_FLAG]: {
      key: STAND_IN_FLAG,
      enabled: true,
      variant: null,
      reason: { code: 'condition_match', condition_index: 0, description: '' },
      metadata: { id: 1, version: 1, payload: null },
    },
  },
  errorsWhileComputingFlags: false,
};

export interface SentToPostHog {
  readonly path: string;
  readonly body: string;
}

/**
 * Runs a PostHog stand-in with one flag on, and collects every request it is sent.
 */
export async function sentToPostHog(
  use: (posthog: PostHogEnv) => Promise<unknown>,
): Promise<readonly SentToPostHog[]> {
  const sent: SentToPostHog[] = [];
  await withLocalServer(
    (request, response) => {
      void bodyOf(request).then((body) => {
        sent.push({ path: String(request.url), body });
        response.setHeader('content-type', 'application/json');
        response.end(JSON.stringify(ONE_FLAG_ON));
      });
    },
    (host) => use({ host, projectKey: 'phc_test', personalKey: null }),
  );
  return sent;
}

async function bodyOf(request: IncomingMessage): Promise<string> {
  const body = await buffer(request);
  const isZipped = request.headers['content-encoding'] === 'gzip';
  return (isZipped ? gunzipSync(body) : body).toString('utf8');
}
