import type { IncomingMessage } from 'node:http';

import { createProductAnalytics } from './analytics.js';
import type { ApiDependencies } from './dependencies.js';
import { createFlagService } from './flags.js';

const USAGE_HEADER = 'x-trellis-usage';
const USAGE_OFF = 'off';

/**
 * Gives a request from a phone with usage counts switched off an API that has no PostHog, so no
 * route can count it. Every flag then reads as off, as it does on that phone. Crash reports stay,
 * because they name neither the person nor the garden.
 */
export function respectUsageChoice(
  deps: ApiDependencies,
  request: IncomingMessage,
): ApiDependencies {
  if (!isUsageOff(request.headers[USAGE_HEADER])) return deps;
  return { ...deps, analytics: createProductAnalytics(null), flags: createFlagService(null) };
}

function isUsageOff(header: string | string[] | undefined): boolean {
  return typeof header === 'string' && header.trim().toLowerCase() === USAGE_OFF;
}
