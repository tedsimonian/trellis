import { loadEnv } from '@trellis/config';
import { serve } from 'inngest/node';

import { engineFunctions, inngest } from './index.js';
import { refuseUnrunnableSchedules } from './schedules.js';

loadEnv();
refuseUnrunnableSchedules();

// Vercel's Node runtime hands a function the same request and response objects `node:http` does,
// and it looks for a default export. https://vercel.com/docs/functions/runtimes/node-js
const handler = serve({ client: inngest, functions: engineFunctions });

export default handler;
