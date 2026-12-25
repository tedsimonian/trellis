import { PostHog } from 'posthog-node';

import type { PostHogEnv } from './env.js';

export interface ProductEvent {
  readonly distinctId: string;
  readonly event: string;
  readonly appVersion: string | null;
  readonly properties: Readonly<Record<string, string | number | boolean | null>>;
}

export interface ProductAnalytics {
  capture(event: ProductEvent): Promise<void>;
}

const SILENT: ProductAnalytics = {
  capture: () => Promise.resolve(),
};

/**
 * Builds the product analytics writer. A missing PostHog key records nothing.
 */
export function createProductAnalytics(posthog: PostHogEnv | null): ProductAnalytics {
  if (posthog === null) return SILENT;
  return liveAnalytics(posthog);
}

function liveAnalytics(posthog: PostHogEnv): ProductAnalytics {
  const client = new PostHog(posthog.projectKey, { host: posthog.host });
  return {
    capture: async (event) => {
      client.capture({
        distinctId: event.distinctId,
        event: event.event,
        properties: {
          ...event.properties,
          surface: 'api',
          ...(event.appVersion === null ? {} : { $app_version: event.appVersion }),
        },
      });
      await flush(client);
    },
  };
}

async function flush(client: PostHog): Promise<void> {
  try {
    await client.flush();
  } catch {
    return;
  }
}

/**
 * Reads the app version the phone named. A blank header stays absent.
 */
export function appVersionIn(header: string | string[] | undefined): string | null {
  if (typeof header !== 'string') return null;
  const trimmed = header.trim();
  return trimmed === '' ? null : trimmed;
}
