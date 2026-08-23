import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The refusal's wiring, tested at the route rather than at the function.
 *
 * `schedules.test.ts` proves what `refuseUnrunnableSchedules` decides, by
 * calling it. Nothing there touches the one line that makes the decision reach
 * anybody, which is the bare call at module scope in `handler.ts`, so deleting
 * that line left the whole suite green while the safety net did nothing and the
 * incident class came back. This imports the route the way Vercel and
 * `dev-server.ts` import it, and asks whether it can be had at all.
 *
 * The credentials reader is the only thing stood in for, so a deployment holding
 * none is a mock that throws rather than a missing `.env`, and the test needs no
 * network, no device and no real credential.
 */

/** The reader `loadEngineEnv` is replaced by, so a test can say what it answers. */
const { readCredentials } = vi.hoisted(() => ({ readCredentials: vi.fn() }));

vi.mock('./env.js', () => ({ loadEngineEnv: readCredentials }));

/** What `loadEngineEnv` says on a deployment that was handed no credentials. */
const NO_CREDENTIALS =
  'The engine cannot start:\nInvalid input: expected string, received undefined at SUPABASE_URL';

describe('the route', () => {
  beforeEach(() => {
    vi.resetModules();
    readCredentials.mockReset();
    // The develop lane, which is where the two hourly crons run, so the refusal
    // has something to refuse. A stood down environment would return early and
    // prove nothing about the wiring.
    vi.stubEnv('VERCEL_ENV', 'preview');
    vi.stubEnv('VERCEL_TARGET_ENV', 'develop');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('cannot be had at all where the deployment would register a cron it cannot run', async () => {
    readCredentials.mockImplementation(() => {
      throw new Error(NO_CREDENTIALS);
    });

    await expect(import('./handler.js')).rejects.toThrow(/cannot read the credentials/);
  });

  it('is served where the deployment holds the credentials a pass needs', async () => {
    readCredentials.mockReturnValue({ SUPABASE_URL: 'https://example.supabase.co' });

    const { default: handler } = await import('./handler.js');

    expect(handler).toBeTypeOf('function');
  });
});
