import {
  EMPTY_READING,
  FLAG_OFF,
  flagStateFrom,
  personPropertiesFrom,
  type FlagPlace,
  type FlagReading,
  type FlagState,
  type FlagSubject,
} from '@trellis/flags';
import { PostHog, type FeatureFlagEvaluations } from 'posthog-node';

import type { PostHogEnv } from './env.js';
import type { GardenSnapshot } from './store.js';

export interface FlagService {
  readingFor(subject: FlagSubject): Promise<FlagReading>;
  readFlag(subject: FlagSubject, key: string): Promise<FlagState>;
}

const OFF_FLAGS: FlagService = {
  readingFor: () => Promise.resolve(EMPTY_READING),
  readFlag: () => Promise.resolve(FLAG_OFF),
};

/**
 * Builds the flag reader the API uses. A missing PostHog key leaves every flag off.
 */
export function createFlagService(posthog: PostHogEnv | null): FlagService {
  if (posthog === null) return OFF_FLAGS;
  return liveFlags(posthog);
}

/**
 * Names the person a flag evaluation is for. The Supabase Auth user id is the distinct id.
 */
export function subjectFrom(authUserId: string, garden: GardenSnapshot): FlagSubject {
  return { distinctId: authUserId, place: placeFrom(garden) };
}

function liveFlags(posthog: PostHogEnv): FlagService {
  const client = posthogClient(posthog);
  return {
    readingFor: (subject) => evaluate(client, { subject, exposure: 'bootstrap' }),
    readFlag: async (subject, key) => {
      const reading = await evaluate(client, { subject, exposure: 'used', onlyKey: key });
      await flush(client);
      return reading[key] ?? FLAG_OFF;
    },
  };
}

function posthogClient(posthog: PostHogEnv): PostHog {
  if (posthog.personalKey === null) {
    return new PostHog(posthog.projectKey, { host: posthog.host });
  }
  return new PostHog(posthog.projectKey, {
    host: posthog.host,
    personalApiKey: posthog.personalKey,
  });
}

async function evaluate(
  client: PostHog,
  request: {
    readonly subject: FlagSubject;
    readonly exposure: 'bootstrap' | 'used';
    readonly onlyKey?: string;
  },
): Promise<FlagReading> {
  try {
    identify(client, request.subject);
    const flags = await client.evaluateFlags(request.subject.distinctId, {
      personProperties: personPropertiesFrom(request.subject.place),
      ...(request.onlyKey === undefined ? {} : { flagKeys: [request.onlyKey] }),
    });
    return readingFrom(flags, request.exposure);
  } catch {
    return EMPTY_READING;
  }
}

function identify(client: PostHog, subject: FlagSubject): void {
  client.identify({
    distinctId: subject.distinctId,
    properties: personPropertiesFrom(subject.place),
  });
}

function readingFrom(flags: FeatureFlagEvaluations, exposure: 'bootstrap' | 'used'): FlagReading {
  const reading: Record<string, FlagState> = {};
  for (const key of flags.keys) {
    const value = flags.getFlag(key, { sendFeatureFlagEvents: exposure === 'used' });
    reading[key] = flagStateFrom(
      typeof value === 'boolean' || typeof value === 'string' ? value : undefined,
    );
  }
  return reading;
}

async function flush(client: PostHog): Promise<void> {
  try {
    await client.flush();
  } catch {
    return;
  }
}

function placeFrom(garden: GardenSnapshot): FlagPlace {
  return {
    countryCode: garden.person.country_code,
    place: garden.person.lookup_name,
    timezone: garden.person.timezone,
    latitude: garden.person.latitude,
    longitude: garden.person.longitude,
  };
}
