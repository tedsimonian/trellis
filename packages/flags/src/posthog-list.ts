import process from 'node:process';

import { readRepositoryEnvFile } from '@trellis/config';

export interface FlagListConnection {
  readonly personalKey: string;
  readonly projectId: string;
  readonly appHost: string;
}

/**
 * Reads the PostHog credentials that can list flag definitions. A missing name leaves the list unread.
 */
export function flagListConnection(
  source: NodeJS.ProcessEnv = { ...readRepositoryEnvFile(), ...process.env },
): FlagListConnection | null {
  const personalKey = text(source['POSTHOG_PERSONAL_API_KEY']);
  const projectId = text(source['POSTHOG_PROJECT_ID']);
  const appHost = postHogAppHost(source);
  if (personalKey === null || projectId === null || appHost === null) return null;
  return { personalKey, projectId, appHost };
}

/**
 * Lists the feature flag keys PostHog currently holds for this project.
 */
export async function listPostHogFlagKeys(
  connection: FlagListConnection,
): Promise<readonly string[]> {
  const keys: string[] = [];
  let url: string | null =
    `${connection.appHost}/api/projects/${connection.projectId}/feature_flags/?limit=100`;
  while (url !== null) {
    const page = await readFlagPage(connection.personalKey, url);
    keys.push(...page.keys);
    url = page.next;
  }
  return keys;
}

async function readFlagPage(
  personalKey: string,
  url: string,
): Promise<{ readonly keys: readonly string[]; readonly next: string | null }> {
  const response = await fetch(url, { headers: { authorization: `Bearer ${personalKey}` } });
  if (!response.ok) {
    throw new Error(`PostHog flag list failed with status ${String(response.status)}.`);
  }
  const payload: unknown = await response.json();
  return pageFrom(payload);
}

function pageFrom(payload: unknown): {
  readonly keys: readonly string[];
  readonly next: string | null;
} {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('PostHog flag list returned no page.');
  }
  const record = payload as { results?: unknown; next?: unknown };
  return { keys: keysIn(record.results), next: nextPage(record.next) };
}

function keysIn(results: unknown): readonly string[] {
  if (!Array.isArray(results)) return [];
  return results.flatMap((row) => keyOf(row));
}

function nextPage(next: unknown): string | null {
  return typeof next === 'string' && next !== '' ? next : null;
}

function keyOf(row: unknown): readonly string[] {
  const key = keyText(row);
  return key === null ? [] : [key];
}

function keyText(row: unknown): string | null {
  if (!isRecord(row)) return null;
  return nonempty(row['key']);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function nonempty(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/**
 * Finds the address that answers PostHog's own API, which is not the one that takes events.
 */
export function postHogAppHost(source: NodeJS.ProcessEnv): string | null {
  const explicit = text(source['POSTHOG_APP_HOST']);
  if (explicit !== null) return explicit.replace(/\/$/u, '');
  const host = text(source['POSTHOG_HOST']);
  if (host === null) return null;
  return host.replace('.i.posthog.com', '.posthog.com').replace(/\/$/u, '');
}

function text(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}
