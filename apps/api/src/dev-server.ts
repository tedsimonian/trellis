import http from 'node:http';
import process from 'node:process';

import { loadCatalogue } from '@trellis/catalogue';

import { createProductAnalytics } from './analytics.js';
import { readWallClock } from './clock.js';
import { createCrashReports } from './crash-reports.js';
import { loadApiEnv } from './env.js';
import { createFlagService } from './flags.js';
import { handleApi } from './handler.js';
import { createSupabaseStore } from './supabase-store.js';

const DEFAULT_PORT = 3020;

const env = loadApiEnv();
const catalogue = await loadCatalogue();
if (catalogue.failures.length > 0) {
  throw new Error(catalogue.failures.map((failure) => failure.problem).join('\n'));
}

const deps = {
  env,
  store: createSupabaseStore(env),
  catalogue: catalogue.records,
  clock: readWallClock,
  flags: createFlagService(env.posthog),
  analytics: createProductAnalytics(env.posthog),
  crashes: createCrashReports(env),
};

const port = Number.parseInt(process.env['PORT'] ?? String(DEFAULT_PORT), 10);

http
  .createServer((request, response) => {
    void handleApi(deps, request, response);
  })
  .listen(port, () => {
    console.log(`The product API is serving on port ${String(port)}.`);
  });
