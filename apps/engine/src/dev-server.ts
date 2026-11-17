import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import process from 'node:process';

import { SIGN_IN_IDENTITY_ROUTE, SENSOR_CONNECT_ROUTE } from '@trellis/domain';

import handler from './handler.js';
import signInIdentity from './sign-in-identity/handler.js';
import sensorConnect from './sensors/handler.js';

const DEFAULT_PORT = 3010;

const HANDLER_PATH = '/api/inngest';

type Route = readonly [string, (request: IncomingMessage, response: ServerResponse) => unknown];

const ROUTES: readonly Route[] = [
  [HANDLER_PATH, handler],
  [SIGN_IN_IDENTITY_ROUTE, signInIdentity],
  [SENSOR_CONNECT_ROUTE, sensorConnect],
];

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
      .end(
        `The engine serves ${HANDLER_PATH}, ${SIGN_IN_IDENTITY_ROUTE} and ${SENSOR_CONNECT_ROUTE}, and nothing else.\n`,
      );
  })
  .listen(port, () => {
    console.log(
      `The engine is serving ${HANDLER_PATH}, ${SIGN_IN_IDENTITY_ROUTE} and ${SENSOR_CONNECT_ROUTE} on port ${port}.`,
    );
  });
