import { describe, expect, it, vi } from 'vitest';

import { readRepositoryEnvFile } from '@trellis/config';

import { checkPublishTarget, resolvePublishTarget } from './target.js';

import type * as Config from '@trellis/config';

// Only the file reader is stood in for. Everything else this module reads out
// of `@trellis/config` is a pure fact about what a project reference and its
// address look like, and a stand-in for one of those would be a second copy of
// the shape these cases exist to check.
vi.mock('@trellis/config', async (importOriginal) => ({
  ...(await importOriginal<typeof Config>()),
  readRepositoryEnvFile: vi.fn(() => ({})),
}));

/** A well-formed development environment, which each case below breaks one way. */
const GOOD = {
  SUPABASE_PROJECT_REF: 'abcdefghijklmnopqrst',
  SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_notarealkey',
};

describe('checkPublishTarget', () => {
  it('accepts an environment whose three values agree', () => {
    expect(checkPublishTarget(GOOD)).toEqual({
      projectRef: 'abcdefghijklmnopqrst',
      url: 'https://abcdefghijklmnopqrst.supabase.co',
      secretKey: 'sb_secret_notarealkey',
    });
  });

  it('refuses an address that names a different project from the reference', () => {
    expect(() =>
      checkPublishTarget({ ...GOOD, SUPABASE_URL: 'https://zzzzzzzzzzzzzzzzzzzz.supabase.co' }),
    ).toThrow(/name different projects/);
  });

  it('refuses the publishable key, which cannot write to the crop tables', () => {
    expect(() =>
      checkPublishTarget({ ...GOOD, SUPABASE_SECRET_KEY: 'sb_publishable_notarealkey' }),
    ).toThrow(/secret key/);
  });

  it('refuses a project reference that is not one', () => {
    expect(() => checkPublishTarget({ ...GOOD, SUPABASE_PROJECT_REF: 'nope' })).toThrow(
      /twenty lower-case letters/,
    );
  });

  it('refuses a run whose caller expected a different project', () => {
    expect(() => checkPublishTarget(GOOD, 'zzzzzzzzzzzzzzzzzzzz')).toThrow(/Refusing to publish/);
  });

  it('reads its three names and ignores everything else in the file', () => {
    const withNeighbours = {
      ...GOOD,
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_notarealkey',
      EXPO_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
      AI_GATEWAY_API_KEY: 'notarealkey',
    };
    expect(checkPublishTarget(withNeighbours).projectRef).toBe('abcdefghijklmnopqrst');
  });
});

describe('resolvePublishTarget', () => {
  it('reads the default environment file and never names another', () => {
    vi.mocked(readRepositoryEnvFile).mockReturnValue(GOOD);

    expect(resolvePublishTarget().projectRef).toBe('abcdefghijklmnopqrst');

    // Both files carry the same three names, so this pins which one is read
    // rather than which project is reached. They name the one database today
    // and they did disagree between 31 August and 2 September 2026, so
    // `--expect-project-ref` stays the thing that says a run is writing where
    // it was meant to.
    expect(vi.mocked(readRepositoryEnvFile).mock.calls).toStrictEqual([[]]);
  });
});
