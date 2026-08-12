import http from 'node:http';
import process from 'node:process';

import { serve } from 'inngest/node';

import { engineFunctions, inngest } from './index.js';

/**
 * The engine, served locally so `npx inngest-cli dev` can discover it.
 *
 * Vercel is where this deploys and `api/inngest.ts` is the route it deploys as,
 * but `vercel dev` needs a linked Vercel project and linking one is firstmate's
 * step rather than this repository's. So local development serves the same
 * handler over `node:http`, with the same client and the same function list,
 * which is the whole of the difference between the two.
 *
 *   npx inngest-cli@latest dev -u http://127.0.0.1:3010/api/inngest
 */

/** The port the development handler answers on. Overridden by `PORT`. */
const DEFAULT_PORT = 3010;

/** The path Inngest introspects and runs steps against, the same one Vercel serves. */
const HANDLER_PATH = '/api/inngest';

const handler = serve({ client: inngest, functions: engineFunctions });
const port = Number.parseInt(process.env['PORT'] ?? String(DEFAULT_PORT), 10);

http
  .createServer((request, response) => {
    if (request.url?.startsWith(HANDLER_PATH) === true) {
      handler(request, response);
      return;
    }
    response.writeHead(404).end('The engine serves one route, which is /api/inngest.\n');
  })
  .listen(port, () => {
    console.log(`The engine is serving ${HANDLER_PATH} on port ${port}.`);
  });
