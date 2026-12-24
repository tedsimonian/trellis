import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const PRODUCT_SURFACE = 'product-page';

/**
 * Reads a public crash file, or an empty string when it is missing.
 *
 * @param path - Absolute path of the file
 * @returns Trimmed file text, or an empty string
 */
function readPublicText(path) {
  try {
    return readFileSync(path, 'utf8').trim();
  } catch {
    return '';
  }
}

/**
 * Builds the product-page crash config. Reporting stays off when the DSN or version is missing.
 *
 * @param root - Absolute path of the landing folder
 * @returns Surface, release and DSN, or null
 */
export function productCrashConfig(root) {
  const fromEnv = process.env.SENTRY_DSN;
  const dsn =
    typeof fromEnv === 'string' && fromEnv.trim() !== ''
      ? fromEnv.trim()
      : readPublicText(join(root, 'crash-public-dsn'));
  const release = readPublicText(join(root, 'crash-release'));
  if (dsn === '' || release === '') return null;
  return { dsn, release, surface: PRODUCT_SURFACE };
}

/**
 * Turns a thrown value into a Sentry exception pair.
 *
 * @param error - The thrown value
 * @returns Exception type and message
 */
function crashParts(error) {
  if (error instanceof Error) return { type: error.name, value: error.message };
  return { type: 'Error', value: String(error) };
}

/**
 * Parses a Sentry DSN into the envelope endpoint. A malformed DSN sends nothing.
 *
 * @param dsn - Public client DSN
 * @returns Envelope URL and public key, or null
 */
function sentryTarget(dsn) {
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/^\/+/u, '');
    if (url.username === '' || projectId === '') return null;
    return {
      key: url.username,
      envelopeUrl: `${url.protocol}//${url.host}/api/${projectId}/envelope/`,
    };
  } catch {
    return null;
  }
}

/**
 * Builds one crash event. The surface and release are always present.
 *
 * @param config - Product-page crash config
 * @param error - The thrown value
 * @returns Event payload
 */
function crashEvent(config, error) {
  const parts = crashParts(error);
  return {
    event_id: randomUUID().replaceAll('-', ''),
    timestamp: Date.now() / 1000,
    platform: 'node',
    level: 'error',
    release: config.release,
    tags: { surface: config.surface },
    exception: { values: [parts] },
  };
}

/**
 * Sends one crash to the Trellis Sentry project.
 *
 * @param config - Product-page crash config
 * @param error - The thrown value
 */
export async function captureProductCrash(config, error) {
  if (config === null) return;
  if (config.release === '' || config.surface !== PRODUCT_SURFACE) return;
  const target = sentryTarget(config.dsn);
  if (target === null) return;
  const event = crashEvent(config, error);
  const body = `${JSON.stringify({ event_id: event.event_id, dsn: config.dsn })}\n${JSON.stringify({ type: 'event' })}\n${JSON.stringify(event)}`;
  try {
    await fetch(target.envelopeUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-sentry-envelope',
        'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${target.key}, sentry_client=trellis-landing/1.0`,
      },
      body,
    });
  } catch {
    return;
  }
}

/**
 * Starts process-level crash reporting for the product page.
 *
 * @param root - Absolute path of the landing folder
 * @returns Loaded crash config, or null when reporting is off
 */
export function startProductCrashReports(root) {
  const config = productCrashConfig(root);
  if (config === null) return null;
  process.on('uncaughtException', (error) => {
    void captureProductCrash(config, error).finally(() => {
      process.exit(1);
    });
  });
  process.on('unhandledRejection', (reason) => {
    void captureProductCrash(config, reason);
  });
  return config;
}
