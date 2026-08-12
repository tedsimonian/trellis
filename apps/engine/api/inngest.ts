import { serve } from 'inngest/node';

import { engineFunctions, inngest } from '../src/index.js';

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
 * `src/dev-server.ts` without a second wiring of the same list.
 */
export default serve({ client: inngest, functions: engineFunctions });
