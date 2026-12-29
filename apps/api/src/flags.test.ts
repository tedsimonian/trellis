import assert from 'node:assert/strict';
import type { IncomingMessage } from 'node:http';
import { buffer } from 'node:stream/consumers';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';

import { createProductAnalytics } from './analytics.js';
import type { PostHogEnv } from './env.js';
import { createFlagService, subjectFrom } from './flags.js';
import { withLocalServer } from './local-server.js';
import { createMemoryStore } from './memory-store.js';
import type { GardenSnapshot } from './store.js';

const AUTH_USER = '018fadd0-0000-7000-8000-000000000001';
const FLAG = 'any-flag';
const ONE_FLAG_ON = {
  flags: {
    [FLAG]: {
      key: FLAG,
      enabled: true,
      variant: null,
      reason: { code: 'condition_match', condition_index: 0, description: '' },
      metadata: { id: 1, version: 1, payload: null },
    },
  },
  errorsWhileComputingFlags: false,
};

interface Sent {
  readonly path: string;
  readonly body: string;
}

async function bodyOf(request: IncomingMessage): Promise<string> {
  const body = await buffer(request);
  const isZipped = request.headers['content-encoding'] === 'gzip';
  return (isZipped ? gunzipSync(body) : body).toString('utf8');
}

async function sentToPostHog(use: (posthog: PostHogEnv) => Promise<unknown>): Promise<Sent[]> {
  const sent: Sent[] = [];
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

async function gardenInVancouver(): Promise<GardenSnapshot> {
  const garden = await createMemoryStore().readGarden('anyone');
  return {
    ...garden,
    person: {
      ...garden.person,
      lookup_name: 'Vancouver, British Columbia',
      latitude: 49.24966,
      longitude: -123.11934,
      timezone: 'America/Vancouver',
      country_code: 'CA',
    },
  };
}

async function readOneFlag(posthog: PostHogEnv): Promise<void> {
  const subject = subjectFrom(AUTH_USER, await gardenInVancouver());
  await createFlagService(posthog).readFlag(subject, FLAG);
}

await test('a flag read tells PostHog the country and region and nothing closer', async () => {
  const sent = (await sentToPostHog(readOneFlag)).map(({ body }) => body).join('\n');
  assert.match(sent, /"region":"British Columbia"/);
  assert.match(sent, /"country_code":"CA"/);
  assert.doesNotMatch(sent, /49\.2|123\.1|latitude|longitude|Vancouver, |\$identify|"\$set"/);
});

await test('PostHog is told not to guess a place from the IP address', async () => {
  const sent = await sentToPostHog(async (posthog) => {
    await readOneFlag(posthog);
    await createProductAnalytics(posthog).capture({
      distinctId: AUTH_USER,
      event: 'garden_time_saved',
      appVersion: null,
      properties: {},
    });
  });
  const flagCalls = sent.filter(({ path }) => path.startsWith('/flags'));
  const events = sent.filter(({ path }) => !path.startsWith('/flags'));
  assert.equal(flagCalls.length, 1);
  assert.equal(events.length, 2);
  for (const { body } of flagCalls) assert.match(body, /"geoip_disable":true/);
  for (const { body } of events) assert.match(body, /"\$geoip_disable":true/);
});
