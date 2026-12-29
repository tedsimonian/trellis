import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createProductAnalytics } from './analytics.js';
import type { PostHogEnv } from './env.js';
import { createFlagService, subjectFrom } from './flags.js';
import { createMemoryStore } from './memory-store.js';
import { STAND_IN_FLAG, sentToPostHog } from './posthog-stand-in.js';
import type { GardenSnapshot } from './store.js';

const AUTH_USER = '018fadd0-0000-7000-8000-000000000001';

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
  await createFlagService(posthog).readFlag(subject, STAND_IN_FLAG);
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
