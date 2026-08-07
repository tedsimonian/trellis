import process from 'node:process';

import { startCurator } from './server.js';

/**
 * The port the curator listens on.
 *
 * Fixed rather than random so the bookmark keeps working, and high enough to
 * need no privilege. Override with `PORT` when something else already answers.
 */
const DEFAULT_PORT = 4319;

const server = await startCurator(Number(process.env['PORT'] ?? DEFAULT_PORT));
console.log(`Trellis curator on ${server.url}`);
