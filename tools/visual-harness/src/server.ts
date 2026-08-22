import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createConnection } from 'node:net';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { readFile } from 'node:fs/promises';

/**
 * The two things this harness needs from a web server, and nothing else: a way
 * to know whether one is already answering on a port, and a static server for
 * the prototype's own directory.
 */

/**
 * How long a port is given to answer before it is called free, in milliseconds.
 *
 * Short, because the only server this ever probes is on the loopback interface
 * and either answers at once or is not there.
 */
const PORT_PROBE_TIMEOUT_MS = 500;

/** The one interface anything here binds to. Nothing this harness runs belongs on a network. */
export const LOOPBACK = '127.0.0.1';

/**
 * What each extension is served as. Enough for the four files the prototype is
 * made of, and for the one face `pinned-face.ts` serves beside them.
 */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
};

/**
 * Whether something is already listening on a port.
 *
 * Asked before anything is started, because starting a second server on a port
 * that already answers is how two runs end up screenshotting each other's
 * pages.
 *
 * @param port - The port to probe.
 * @returns True when a connection was accepted.
 */
export async function portAnswers(port: number): Promise<boolean> {
  return await new Promise<boolean>((settle) => {
    const socket = createConnection({ host: LOOPBACK, port });
    const finish = (answered: boolean): void => {
      socket.destroy();
      settle(answered);
    };
    socket.setTimeout(PORT_PROBE_TIMEOUT_MS, () => {
      finish(false);
    });
    socket.once('connect', () => {
      finish(true);
    });
    socket.once('error', () => {
      finish(false);
    });
  });
}

/**
 * Resolves a request path inside the served directory, or refuses it.
 *
 * @param root - The directory being served.
 * @param indexFile - What `/` means.
 * @param requestUrl - The raw request URL.
 * @returns An absolute path inside the root, or null when the request escaped it.
 */
function resolveRequest(root: string, indexFile: string, requestUrl: string): string | null {
  const [pathOnly = '/'] = requestUrl.split('?');
  const decoded = decodeURIComponent(pathOnly);
  const relative = decoded === '/' ? indexFile : normalize(decoded).replace(/^[/\\]+/u, '');
  const absolute = resolve(join(root, relative));
  return absolute === root || absolute.startsWith(root + sep) ? absolute : null;
}

/**
 * Serves one directory over loopback, for as long as the harness needs it.
 *
 * Written here rather than taken as a dependency because it serves four files
 * to one browser on one machine, and because the alternative is a package whose
 * whole surface is larger than this file.
 *
 * @param root - The directory to serve.
 * @param indexFile - The file `/` resolves to, relative to the root.
 * @param port - The port to bind.
 * @returns The running server.
 * @throws {Error} When the port is already answering.
 */
export async function serveDirectory(
  root: string,
  indexFile: string,
  port: number,
): Promise<Server> {
  if (await portAnswers(port)) {
    throw new Error(
      `Port ${String(port)} already answers. Stop whatever is on it, or pass a different --port.`,
    );
  }

  const absoluteRoot = resolve(root);
  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    const target = resolveRequest(absoluteRoot, indexFile, request.url ?? '/');
    if (target === null) {
      response.writeHead(403).end();
      return;
    }
    readFile(target).then(
      (body) => {
        response
          .writeHead(200, {
            'content-type':
              CONTENT_TYPES[extname(target).toLowerCase()] ?? 'application/octet-stream',
            // Nothing here is ever served twice from the same bytes on purpose:
            // a stale stylesheet is the failure this whole harness exists to
            // make visible, so it must not be the failure the harness has.
            'cache-control': 'no-store',
            // A font is fetched under the cross-origin rules whatever else on
            // the page is not, and the pages that ask for the pinned face are
            // on other ports: the prototype on its own, the app on Expo's. So
            // the face would be refused without this. Open to anything, because
            // this binds to loopback alone and serves files a person on this
            // machine can already read.
            'access-control-allow-origin': '*',
          })
          .end(body);
      },
      () => {
        response.writeHead(404).end();
      },
    );
  });

  await new Promise<void>((ready) => {
    server.listen(port, LOOPBACK, ready);
  });
  return server;
}

/**
 * Stops a server and waits for it to let go of its port.
 *
 * @param server - The server to stop.
 */
export async function closeServer(server: Server): Promise<void> {
  await new Promise<void>((closed) => {
    server.close(() => {
      closed();
    });
  });
}
