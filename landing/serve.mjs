import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const WAITLIST_PATH = join(ROOT, 'data', 'waitlist.json');
const PORT = Number(process.env.TRELLIS_LANDING_PORT ?? '8787');
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const EMAIL_MAX = 254;
const BODY_MAX = 4096;

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

/**
 * Reads the waitlist file, or an empty list when the file is missing.
 *
 * @returns the stored waitlist document
 */
async function readWaitlist() {
  try {
    return JSON.parse(await readFile(WAITLIST_PATH, 'utf8'));
  } catch {
    return { entries: [] };
  }
}

/**
 * Writes the waitlist document back to disk.
 *
 * @param store - the waitlist document to keep
 */
async function writeWaitlist(store) {
  await writeFile(WAITLIST_PATH, `${JSON.stringify(store, null, 2)}\n`);
}

/**
 * Collects a request body up to a small cap.
 *
 * @param req - the incoming request
 * @returns the body text
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > BODY_MAX) {
        reject(new Error('too-large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

/**
 * Sends a JSON response.
 *
 * @param res - the server response
 * @param status - the HTTP status
 * @param body - the JSON value
 */
function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

/**
 * Stores one waitlist signup, or reports that the email is already present.
 *
 * @param req - the incoming request
 * @param res - the server response
 */
async function handleWaitlist(req, res) {
  let parsed;
  try {
    parsed = JSON.parse(await readBody(req));
  } catch {
    sendJson(res, 400, { ok: false, error: 'Send a valid email address.' });
    return;
  }

  const website = typeof parsed.website === 'string' ? parsed.website.trim() : '';
  if (website !== '') {
    sendJson(res, 200, { ok: true, status: 'subscribed', email: '' });
    return;
  }

  const email = typeof parsed.email === 'string' ? parsed.email.trim().toLowerCase() : '';
  if (email === '' || email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email)) {
    sendJson(res, 400, { ok: false, error: 'Please enter a valid email address.' });
    return;
  }

  const source = typeof parsed.source === 'string' ? parsed.source.slice(0, 40) : 'page';
  const store = await readWaitlist();
  const existing = store.entries.find((entry) => entry.email === email);
  if (existing !== undefined) {
    sendJson(res, 200, { ok: true, status: 'already_subscribed', email });
    return;
  }

  store.entries.push({
    email,
    source,
  });
  await writeWaitlist(store);
  sendJson(res, 200, { ok: true, status: 'subscribed', email });
}

/**
 * Serves a file from the landing folder.
 *
 * @param urlPath - the request path
 * @param res - the server response
 */
async function serveStatic(urlPath, res) {
  const relative = urlPath === '/' ? '/index.html' : urlPath;
  const safe = normalize(relative).replace(/^(\.\.(\/|\\|$))+/, '');
  const filePath = join(ROOT, safe);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const body = await readFile(filePath);
    const type = TYPES[extname(filePath)] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${String(PORT)}`);
  if (req.method === 'POST' && url.pathname === '/waitlist') {
    handleWaitlist(req, res).catch(() => {
      sendJson(res, 500, { ok: false, error: 'Could not save your email right now.' });
    });
    return;
  }
  if (req.method === 'GET' || req.method === 'HEAD') {
    serveStatic(url.pathname, res).catch(() => {
      res.writeHead(500);
      res.end('Server error');
    });
    return;
  }
  res.writeHead(405);
  res.end('Method not allowed');
});

server.listen(PORT, '127.0.0.1', () => {
  process.stdout.write(`Trellis landing on http://127.0.0.1:${String(PORT)}\n`);
});
