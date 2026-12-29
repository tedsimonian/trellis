import http from 'node:http';
import process from 'node:process';

import { createApiHandler } from './host.js';
import { readServedCatalogue } from './served-catalogue.js';

const DEFAULT_PORT = 3020;

const handler = createApiHandler(await readServedCatalogue());

const port = Number.parseInt(process.env['PORT'] ?? String(DEFAULT_PORT), 10);

http
  .createServer((request, response) => {
    void handler(request, response);
  })
  .listen(port, () => {
    console.log(`The product API is serving on port ${String(port)}.`);
  });
