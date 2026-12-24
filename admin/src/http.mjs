import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/**
 * Reads a JSON body from an incoming request.
 *
 * @param request - Node HTTP request
 * @returns Parsed object, or an empty object when the body is empty
 */
export function readJson(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => resolve(parseBody(chunks)));
    request.on('error', reject);
  });
}

function parseBody(chunks) {
  if (chunks.length === 0) return {};
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (text === '') return {};
  return JSON.parse(text);
}

/**
 * Writes a JSON response.
 *
 * @param response - Node HTTP response
 * @param status - HTTP status code
 * @param body - Value to encode as JSON
 */
export function sendJson(response, status, body) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(payload);
}

/**
 * Reads a named cookie from the request.
 *
 * @param request - Node HTTP request
 * @param name - Cookie name
 * @returns Cookie value, or undefined
 */
export function cookieValue(request, name) {
  const header = request.headers.cookie;
  if (header === undefined) return undefined;
  const parts = header.split(';').map((part) => part.trim());
  const match = parts.find((part) => part.startsWith(`${name}=`));
  return match === undefined ? undefined : decodeURIComponent(match.slice(name.length + 1));
}

/**
 * Serves a file from the public folder, or the app shell for unknown paths.
 *
 * @param publicDir - Absolute path of the public folder
 * @param urlPath - Request path
 * @param response - Node HTTP response
 */
export function sendPublic(publicDir, urlPath, response) {
  const safe = urlPath === '/' ? '/index.html' : urlPath;
  const file = join(publicDir, safe.replace(/^\/+/u, ''));
  if (!file.startsWith(publicDir)) {
    sendJson(response, 403, { error: 'Forbidden' });
    return;
  }
  try {
    const body = readFileSync(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    const shell = readFileSync(join(publicDir, 'index.html'));
    response.writeHead(200, { 'content-type': TYPES['.html'] });
    response.end(shell);
  }
}
