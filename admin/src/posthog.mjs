const TREND_DAYS = '-7d';

/**
 * Reports whether this server can query PostHog. No secret value is returned.
 *
 * @returns Connection facts for the staff dashboard
 */
export function posthogConnection() {
  const key = readEnv('POSTHOG_PERSONAL_API_KEY');
  const projectId = readEnv('POSTHOG_PROJECT_ID');
  const appHost = resolveAppHost();
  return {
    connected: Boolean(key && projectId && appHost),
    credential: 'POSTHOG_PERSONAL_API_KEY',
    projectIdSet: Boolean(projectId),
    appHostSet: Boolean(appHost),
    browserSecret: false,
    missing: missingNames(key, projectId, appHost),
  };
}

function readEnv(name) {
  const value = process.env[name];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : '';
}

function resolveAppHost() {
  const explicit = readEnv('POSTHOG_APP_HOST');
  if (explicit !== '') return explicit.replace(/\/$/u, '');
  const host = readEnv('POSTHOG_HOST');
  if (host === '') return '';
  return host.replace('.i.posthog.com', '.posthog.com').replace(/\/$/u, '');
}

function missingNames(key, projectId, appHost) {
  const missing = [];
  if (key === '') missing.push('POSTHOG_PERSONAL_API_KEY');
  if (projectId === '') missing.push('POSTHOG_PROJECT_ID');
  if (appHost === '') missing.push('POSTHOG_APP_HOST');
  return missing;
}

/**
 * Reads chosen product analytics from PostHog, or reports that the server is not connected.
 *
 * @returns Analytics rows, or a disconnected notice with no secret
 */
export async function chosenAnalytics() {
  const connection = posthogConnection();
  if (!connection.connected) {
    return disconnectedAnalytics(connection);
  }
  try {
    const payload = await queryPostHog(dailyPeopleQuery());
    return liveAnalytics(connection, payload);
  } catch (error) {
    return {
      ...connection,
      connected: false,
      sample: false,
      notice: error instanceof Error ? error.message : 'PostHog query failed.',
      series: [],
    };
  }
}

function disconnectedAnalytics(connection) {
  return {
    ...connection,
    sample: true,
    notice:
      'PostHog is not connected. The staff server needs POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID. Sample figures stay labeled sample.',
    series: [],
  };
}

function dailyPeopleQuery() {
  return {
    kind: 'TrendsQuery',
    series: [{ kind: 'EventsNode', event: '$pageview', name: 'Daily people', math: 'dau' }],
    interval: 'day',
    dateRange: { date_from: TREND_DAYS },
  };
}

async function queryPostHog(query) {
  const host = resolveAppHost();
  const projectId = readEnv('POSTHOG_PROJECT_ID');
  const key = readEnv('POSTHOG_PERSONAL_API_KEY');
  const response = await fetch(`${host}/api/projects/${projectId}/query/`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ query }),
  });
  if (!response.ok) {
    throw new Error(`PostHog query failed with status ${response.status}.`);
  }
  return response.json();
}

function liveAnalytics(connection, payload) {
  const first = Array.isArray(payload.results) ? payload.results[0] : undefined;
  const labels = first?.labels ?? first?.days ?? [];
  const data = first?.data ?? [];
  return {
    ...connection,
    sample: false,
    notice: 'Live PostHog product analytics. These figures come from captured events, not the sample store.',
    series: labels.map((day, index) => ({ day, people: Number(data[index] ?? 0) })),
  };
}

/**
 * Lists PostHog feature flag definitions on the server. The secret stays here.
 *
 * @param sampleFlags - Labeled sample flags used when PostHog is not connected
 * @returns Flag rows, or a disconnected notice with no secret
 */
export async function listFlags(sampleFlags = []) {
  const connection = posthogConnection();
  if (!connection.connected) {
    return disconnectedFlags(connection, sampleFlags);
  }
  const host = resolveAppHost();
  const projectId = readEnv('POSTHOG_PROJECT_ID');
  const key = readEnv('POSTHOG_PERSONAL_API_KEY');
  const response = await fetch(`${host}/api/projects/${projectId}/feature_flags/`, {
    headers: { authorization: `Bearer ${key}` },
  });
  if (!response.ok) {
    return {
      ...connection,
      connected: false,
      flags: [],
      notice: `PostHog flag list failed with status ${response.status}.`,
    };
  }
  const payload = await response.json();
  const flags = Array.isArray(payload.results) ? payload.results : [];
  return {
    ...connection,
    sample: false,
    notice: 'Live PostHog feature flags. This dashboard reads them and does not change them.',
    flags: flags.map((row) => ({ key: row.key, name: row.name, active: row.active })),
  };
}

function disconnectedFlags(connection, sampleFlags) {
  return {
    ...connection,
    sample: true,
    notice: disconnectedAnalytics(connection).notice,
    flags: sampleFlags.map((row) => ({
      key: row.id,
      name: row.name,
      active: row.enabled,
      description: row.description,
    })),
  };
}
