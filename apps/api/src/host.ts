import type { IncomingMessage, ServerResponse } from 'node:http';

import type { PlantRecord } from '@trellis/catalogue/pure';

import { createProductAnalytics } from './analytics.js';
import { readWallClock } from './clock.js';
import { createCrashReports } from './crash-reports.js';
import { loadApiEnv } from './env.js';
import { createFlagService } from './flags.js';
import { handleApi } from './handler.js';
import { createSupabasePhotoStore } from './supabase-photo-store.js';
import { createSupabaseStore } from './supabase-store.js';

export type ApiHandler = (request: IncomingMessage, response: ServerResponse) => Promise<void>;

/**
 * Builds the handler a host runs for every route. Throws when the environment lacks a required
 * setting, so a half-configured deployment answers nothing rather than only its public routes.
 */
export function createApiHandler(catalogue: readonly PlantRecord[]): ApiHandler {
  const env = loadApiEnv();
  const deps = {
    env,
    store: createSupabaseStore(env),
    photos: createSupabasePhotoStore(env),
    catalogue,
    clock: readWallClock,
    flags: createFlagService(env.posthog),
    analytics: createProductAnalytics(env.posthog),
    crashes: createCrashReports(env),
  };
  return (request, response) => handleApi(deps, request, response);
}
