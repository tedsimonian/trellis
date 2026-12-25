import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { captureProductCrash, productCrashConfig } from '../crash-reports.mjs';
import { answerWaitlist } from '../waitlist.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const crashConfig = productCrashConfig(ROOT);

/**
 * Reads a Vercel request body that may already be parsed.
 *
 * @param req - the incoming request
 * @returns the posted value
 */
async function readPosted(req) {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text === '' ? {} : JSON.parse(text);
}

/**
 * Stores one waitlist signup from the hosted landing page.
 *
 * @param req - the incoming request
 * @param res - the server response
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end('Method not allowed');
    return;
  }

  let parsed;
  try {
    parsed = await readPosted(req);
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, error: 'Send a valid email address.' }));
    return;
  }

  try {
    const answer = await answerWaitlist(parsed);
    res.statusCode = answer.status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(answer.body));
  } catch (error) {
    await captureProductCrash(crashConfig, error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ ok: false, error: 'Could not save your email right now.' }));
  }
}
