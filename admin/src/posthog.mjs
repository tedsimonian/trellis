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
    appHost,
    projectId,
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
    return liveAnalytics(connection, payloadFromHogql(payload));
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
    notice: 'PostHog not connected',
    series: [],
  };
}

function dailyPeopleQuery() {
  return {
    kind: 'HogQLQuery',
    query: `SELECT toString(toDate(timestamp)) AS day, uniq(person_id) AS people
FROM events
WHERE timestamp >= now() - INTERVAL 7 DAY
  AND event NOT LIKE 'admin_dashboard%'
GROUP BY day
ORDER BY day`,
  };
}

function payloadFromHogql(payload) {
  const rows = Array.isArray(payload.results) ? payload.results : [];
  return {
    results: [
      {
        labels: rows.map((row) => String(row[0] ?? '')),
        data: rows.map((row) => Number(row[1] ?? 0)),
      },
    ],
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
    notice: 'Live PostHog product analytics. Dashboard staff events are left out of these figures.',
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
    flagsUrl: posthogFlagUrl(),
    flags: flags.map((row) => flagRow(row.key, row.name, row.active, row.name, row.id)),
  };
}

function disconnectedFlags(connection, sampleFlags) {
  return {
    ...connection,
    sample: true,
    notice: 'PostHog not connected',
    flagsUrl: posthogFlagUrl(),
    flags: sampleFlags.map((row) => flagRow(row.id, row.name, row.enabled, row.description, row.id)),
  };
}

/**
 * Builds the PostHog web URL where staff change one flag.
 *
 * @param flagId - PostHog flag id when the live list returned one
 * @returns PostHog flag page URL
 */
export function posthogFlagUrl(flagId) {
  const host = resolveAppHost() || 'https://us.posthog.com';
  const projectId = readEnv('POSTHOG_PROJECT_ID');
  const root = projectId === '' ? host : `${host}/project/${projectId}`;
  if (flagId === undefined || flagId === '') return `${root}/feature_flags`;
  return `${root}/feature_flags/${encodeURIComponent(String(flagId))}`;
}

function flagRow(key, name, active, description, flagId) {
  return {
    key,
    name,
    active,
    description: description ?? '',
    url: posthogFlagUrl(flagId),
  };
}
