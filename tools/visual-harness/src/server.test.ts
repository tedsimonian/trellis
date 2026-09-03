import { Agent, get } from 'node:http';
import { createConnection, type Socket } from 'node:net';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { describe, expect, it } from 'vitest';

import { closeServer, LOOPBACK, portAnswers, serveDirectory } from './server.js';

/**
 * The port these tests bind, well away from every port a capture uses.
 *
 * One rather than a fresh one per case, because each case closes the server it
 * started before the next one asks for it, which is the property under test.
 */
const TEST_PORT = 4599;

/** How long a close is given before it is called a hang, in milliseconds. */
const CLOSE_DEADLINE_MS = 2_000;

/** What the race says when the close never came back. */
const HUNG = 'still holding the port';

/**
 * A directory holding one file, which is enough for a request to answer.
 *
 * @returns The directory and the name of the file in it.
 */
async function servedDirectory(): Promise<{ readonly root: string; readonly file: string }> {
  const root = await mkdtemp(join(tmpdir(), 'trellis-harness-server-'));
  const file = 'index.html';
  await writeFile(join(root, file), '<!doctype html><title>a</title>', 'utf8');
  return { root, file };
}

/**
 * Closes a server under a deadline, so a hang is a failed assertion rather than
 * a test that never finishes.
 *
 * @param server - The server to stop.
 * @returns What happened, in words the failure message can carry.
 */
async function closedWithin(server: Awaited<ReturnType<typeof serveDirectory>>): Promise<string> {
  return await Promise.race([
    closeServer(server).then(() => 'closed'),
    new Promise<string>((late) => {
      setTimeout(() => {
        late(HUNG);
      }, CLOSE_DEADLINE_MS).unref();
    }),
  ]);
}

/**
 * Fetches a file over a connection that is kept open afterwards, the way a
 * browser standing on a page keeps its socket to whatever served it.
 *
 * @param port - The port to fetch from.
 * @param file - The file to ask for.
 * @returns The agent holding the socket, so a case can let go of it.
 */
async function fetchAndHoldTheSocket(port: number, file: string): Promise<Agent> {
  const agent = new Agent({ keepAlive: true, maxSockets: 1 });
  await new Promise<void>((read, fail) => {
    const request = get({ host: LOOPBACK, port, path: `/${file}`, agent }, (response) => {
      response.resume();
      response.once('end', read);
    });
    request.once('error', fail);
  });
  return agent;
}

/**
 * Opens a connection and says nothing on it, which is what a browser's
 * speculative preconnect leaves behind.
 *
 * @param port - The port to connect to.
 * @returns The socket, so a case can let go of it.
 */
async function connectAndSayNothing(port: number): Promise<Socket> {
  const socket = createConnection({ host: LOOPBACK, port });
  await new Promise<void>((connected, fail) => {
    socket.once('connect', () => {
      connected();
    });
    socket.once('error', fail);
  });
  return socket;
}

/**
 * A close has to answer whatever the browser has left attached to the port.
 *
 * This is the shape `pnpm shots compare --capture all` hung on: the cards half
 * wrote every picture, and the pinned-face server it closed afterwards was still
 * carrying a socket from the page the browser was standing on, so the run never
 * reached the app half at all.
 */
describe('closeServer', () => {
  it('lets go of its port with a connection that never said anything', async () => {
    const { root, file } = await servedDirectory();
    const server = await serveDirectory(root, file, TEST_PORT);
    const socket = await connectAndSayNothing(TEST_PORT);

    const closed = await closedWithin(server);

    socket.destroy();
    expect(closed).toBe('closed');
    expect(await portAnswers(TEST_PORT)).toBe(false);
  });

  it('lets go of its port with a fetched connection still open', async () => {
    const { root, file } = await servedDirectory();
    const server = await serveDirectory(root, file, TEST_PORT);
    const agent = await fetchAndHoldTheSocket(TEST_PORT, file);

    const closed = await closedWithin(server);

    agent.destroy();
    expect(closed).toBe('closed');
    expect(await portAnswers(TEST_PORT)).toBe(false);
  });

  it('closes a server nothing ever connected to', async () => {
    const { root, file } = await servedDirectory();
    const server = await serveDirectory(root, file, TEST_PORT);

    expect(await closedWithin(server)).toBe('closed');
    expect(await portAnswers(TEST_PORT)).toBe(false);
  });
});
