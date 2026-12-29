import { PostHog, type EventMessage } from 'posthog-node';

import type { PostHogEnv } from './env.js';
import { API_RELEASE } from './release.js';

/**
 * Opens a PostHog client whose events all name the API and a version. The library's own default asks
 * PostHog not to guess a place from the IP address, so nothing here sets it.
 *
 * @param personalKey - lets the client work flags out itself, null for a client that only records
 */
export function apiPostHog(posthog: PostHogEnv, personalKey: string | null): PostHog {
  return new PostHog(posthog.projectKey, {
    host: posthog.host,
    before_send: versioned,
    ...(personalKey === null ? {} : { personalApiKey: personalKey }),
  });
}

/**
 * Adds the API's own version to an event that does not already carry the phone's.
 */
function versioned(event: EventMessage): EventMessage {
  return {
    ...event,
    properties: { $app_version: API_RELEASE, ...event.properties, surface: 'api' },
  };
}
