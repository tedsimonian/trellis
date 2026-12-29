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
import type { FeatureFlagEvaluations, PostHog } from 'posthog-node';

import type { PostHogEnv } from './env.js';
import { regionIn } from './places.js';
import { apiPostHog } from './posthog-client.js';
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
  const client = apiPostHog(posthog, posthog.personalKey);
  return {
    readingFor: (subject) => evaluate(client, { subject, exposure: 'bootstrap' }),
    readFlag: async (subject, key) => {
      const reading = await evaluate(client, { subject, exposure: 'used', onlyKey: key });
      await flush(client);
      return reading[key] ?? FLAG_OFF;
    },
  };
}

/**
 * Works out flags for one person. The place goes with the question and is never saved on the
 * person, so PostHog keeps no record of where an account gardens.
 */
async function evaluate(
  client: PostHog,
  request: {
    readonly subject: FlagSubject;
    readonly exposure: 'bootstrap' | 'used';
    readonly onlyKey?: string;
  },
): Promise<FlagReading> {
  try {
    const flags = await client.evaluateFlags(request.subject.distinctId, {
      personProperties: personPropertiesFrom(request.subject.place),
      ...(request.onlyKey === undefined ? {} : { flagKeys: [request.onlyKey] }),
    });
    return readingFrom(flags, request.exposure);
  } catch {
    return EMPTY_READING;
  }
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
    region: regionIn(garden.person.lookup_name),
    timezone: garden.person.timezone,
  };
}
