import { z } from 'zod';

export const BUILD_COMMIT_EXTRA_KEY = 'buildCommit';

export const EAS_COMMIT_ENV_KEY = 'EAS_BUILD_GIT_COMMIT_HASH';

export interface BuildIdentity {
  readonly version: string | null;
  readonly versionCode: string | null;
  readonly commit: string | null;
}

export function buildCommitIn(extra: unknown): string | null {
  const parsed = z.object({ [BUILD_COMMIT_EXTRA_KEY]: z.string().nonempty() }).safeParse(extra);
  return parsed.success ? parsed.data[BUILD_COMMIT_EXTRA_KEY] : null;
}
