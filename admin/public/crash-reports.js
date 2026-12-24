const ADMIN_SURFACE = 'admin-dashboard';

async function readPublicText(path) {
  try {
    const response = await fetch(path);
    if (!response.ok) return '';
    return (await response.text()).trim();
  } catch {
    return '';
  }
}

function crashParts(error) {
  if (error instanceof Error) return { type: error.name, value: error.message };
  return { type: 'Error', value: String(error) };
}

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

async function sendCrash(config, error) {
  if (config.release === '' || config.surface !== ADMIN_SURFACE) return;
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
        'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${target.key}, sentry_client=trellis-admin/1.0`,
      },
      body,
    });
  } catch {
    return;
  }
}

async function startBrowserCrashReports() {
  const dsn = await readPublicText('/crash-public-dsn');
  const release = await readPublicText('/crash-release');
  if (dsn === '' || release === '') return;
  const config = { dsn, release, surface: ADMIN_SURFACE };
  window.addEventListener('error', (event) => {
    void sendCrash(config, event.error ?? event.message);
  });
  window.addEventListener('unhandledrejection', (event) => {
    void sendCrash(config, event.reason);
  });
}

void startBrowserCrashReports();
