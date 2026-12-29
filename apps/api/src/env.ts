import process from 'node:process';

import { readRepositoryEnvFile } from '@trellis/config';
import { z } from 'zod';

import { PUBLIC_CRASH_DSN } from './public-crash-dsn.js';

const POSTHOG_PROJECT_KEY_PREFIX = 'phc_';
const LOCAL_ENVIRONMENT = 'development';

const apiEnvSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

export interface PostHogEnv {
  readonly projectKey: string;
  readonly host: string;
  readonly personalKey: string | null;
}

export type ApiEnv = z.infer<typeof apiEnvSchema> & {
  readonly posthog: PostHogEnv | null;
  readonly sentryDsn: string;
  readonly environment: string;
};

export function loadApiEnv(
  source: NodeJS.ProcessEnv = { ...readRepositoryEnvFile(), ...process.env },
): ApiEnv {
  const parsed = apiEnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid API environment:\n${z.prettifyError(parsed.error)}`);
  }
  return {
    ...parsed.data,
    posthog: posthogFrom(source),
    sentryDsn: crashDsnIn(source),
    environment: environmentIn(source),
  };
}

function crashDsnIn(source: NodeJS.ProcessEnv): string {
  return text(source['SENTRY_DSN']) ?? PUBLIC_CRASH_DSN;
}

function environmentIn(source: NodeJS.ProcessEnv): string {
  return text(source['VERCEL_ENV']) ?? text(source['NODE_ENV']) ?? LOCAL_ENVIRONMENT;
}

function posthogFrom(source: NodeJS.ProcessEnv): PostHogEnv | null {
  const projectKey = text(source['POSTHOG_KEY']);
  const host = text(source['POSTHOG_HOST']);
  if (projectKey === null || host === null) {
    warnMissingPostHog(projectKey, host);
    return null;
  }
  if (!projectKey.startsWith(POSTHOG_PROJECT_KEY_PREFIX)) {
    warnMissingPostHog(null, host);
    return null;
  }
  return { projectKey, host, personalKey: text(source['POSTHOG_PERSONAL_API_KEY']) };
}

function warnMissingPostHog(projectKey: string | null, host: string | null): void {
  if (process.env['NODE_ENV'] === 'production') return;
  if (projectKey === null) {
    console.warn(
      'POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once POSTHOG_KEY is configured',
    );
  }
  if (host === null) {
    console.warn(
      'POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once POSTHOG_HOST is configured',
    );
  }
}

function text(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}
