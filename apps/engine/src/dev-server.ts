import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import process from 'node:process';

import { IDENTITY_ROUTE } from '@trellis/domain';

import handler from './handler.js';
import identity from './identity/handler.js';

/**
 * The engine, served locally so `npx inngest-cli dev` can discover it.
 *
 * Vercel is where this deploys and the files in `api/` are the routes it
 * deploys as, but `vercel dev` needs a linked Vercel project and linking one is
 * firstmate's step rather than this repository's. So local development serves
 * the same handlers over `node:http`, with the same client and the same
 * function list, which is the whole of the difference between the two.
 *
 *   npx inngest-cli@latest dev -u http://127.0.0.1:3010/api/inngest
 */

/** The port the development handler answers on. Overridden by `PORT`. */
const DEFAULT_PORT = 3010;

/** The path Inngest introspects and runs steps against, the same one Vercel serves. */
const HANDLER_PATH = '/api/inngest';

/** What one route is: a path, and the handler Vercel deploys behind it. */
type Route = readonly [string, (request: IncomingMessage, response: ServerResponse) => unknown];

/** Both routes, each answering exactly what its own file under `api/` answers. */
const ROUTES: readonly Route[] = [
  [HANDLER_PATH, handler],
  [IDENTITY_ROUTE, identity],
];

/**
 * Finds the handler a request belongs to.
 *
 * @param url - The path the request asked for.
 * @returns The handler, or null where nothing here serves it.
 */
function routeFor(url: string | undefined): Route[1] | null {
  return ROUTES.find(([path]) => url?.startsWith(path) === true)?.[1] ?? null;
}

const port = Number.parseInt(process.env['PORT'] ?? String(DEFAULT_PORT), 10);

http
  .createServer((request, response) => {
    const route = routeFor(request.url);
    if (route !== null) {
      route(request, response);
      return;
    }
    response
      .writeHead(404)
      .end(`The engine serves ${HANDLER_PATH} and ${IDENTITY_ROUTE}, and nothing else.\n`);
  })
  .listen(port, () => {
    console.log(`The engine is serving ${HANDLER_PATH} and ${IDENTITY_ROUTE} on port ${port}.`);
  });
