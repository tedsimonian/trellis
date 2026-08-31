import { serve } from 'inngest/node';

import { engineFunctions, inngest } from './index.js';
import { refuseUnrunnableSchedules } from './schedules.js';

/**
 * The one HTTP route this service has.
 *
 * Inngest calls back here to introspect the functions and to run each step, so
 * a deployment is a handler rather than a process: nothing here polls, waits or
 * holds a connection open, and a pass over many gardens is many short calls.
 *
 * `inngest/node` rather than a Vercel-specific adapter because Vercel's Node
 * runtime hands a function the same request and response objects `node:http`
 * does, and the same handler then serves the local development server in
 * `dev-server.ts` without a second wiring of the same list.
 *
 * It lives here rather than in `api/` because `api/inngest.js` is built from
 * this file by `build.ts` and is the only thing Vercel ever sees. See that
 * script for why the deployed function is bundled at all.
 *
 * The default export is the shape Vercel's Node runtime looks for, and esbuild
 * carries an entry's default through to the bundle, so this one declaration
 * answers both callers.
 *
 * The refusal runs first, and it runs here because this file is the only thing
 * Inngest ever talks to. A deployment that would register a cron it holds no
 * credentials for has no working state to offer, so it declines the whole route
 * rather than answering the sync and failing on the hour afterwards. See
 * `schedules.ts` for the two ways that happens and what it costs.
 */
refuseUnrunnableSchedules();

const handler = serve({ client: inngest, functions: engineFunctions });

export default handler;
