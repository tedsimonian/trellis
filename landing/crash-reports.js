const PRODUCT_SURFACE = 'product-page';

/**
 * Reads a public crash file from the product page.
 *
 * @param path - Path of the file on this origin
 * @returns Trimmed file text, or an empty string
 */
async function readPublicText(path) {
  try {
    const response = await fetch(path);
    if (!response.ok) return '';
    return (await response.text()).trim();
  } catch {
    return '';
  }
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
 * Sends one browser crash to the Trellis Sentry project.
 *
 * @param config - Product-page crash config
 * @param error - The thrown value
 */
async function sendCrash(config, error) {
  if (config.release === '' || config.surface !== PRODUCT_SURFACE) return;
  const target = sentryTarget(config.dsn);
  if (target === null) return;
  const event = {
    event_id: crypto.randomUUID().replaceAll('-', ''),
    timestamp: Date.now() / 1000,
    platform: 'javascript',
    level: 'error',
    release: config.release,
    tags: { surface: config.surface },
    exception: { values: [crashParts(error)] },
  };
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
 * Starts browser crash reporting for the product page.
 */
async function startBrowserCrashReports() {
  const dsn = await readPublicText('crash-public-dsn');
  const release = await readPublicText('crash-release');
  if (dsn === '' || release === '') return;
  const config = { dsn, release, surface: PRODUCT_SURFACE };
  globalThis.addEventListener('error', (event) => {
    void sendCrash(config, event.error ?? event.message);
  });
  globalThis.addEventListener('unhandledrejection', (event) => {
    void sendCrash(config, event.reason);
  });
}

void startBrowserCrashReports();
