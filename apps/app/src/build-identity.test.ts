import { describe, expect, it } from 'vitest';

import { BUILD_COMMIT_EXTRA_KEY, EAS_COMMIT_ENV_KEY, buildCommitIn } from './build-identity';

/**
 * Reading the commit back out of the Expo manifest.
 *
 * `app.config.ts` publishes it under one key and the app reads it back under the
 * same one, so the two constants below are the whole of the contract between the
 * build and the screen. Everything else here is the absence: a bundle the
 * development server made has never been through a build worker, and a manifest
 * without a commit in it is an ordinary state rather than a failure.
 */

describe('the contract between the build and the screen', () => {
  it('keeps the manifest key still, because both halves name it', () => {
    expect(BUILD_COMMIT_EXTRA_KEY).toBe('buildCommit');
  });

  it('reads the commit from the variable EAS sets on its own build workers', () => {
    // Not a name this repository chose. Changing it would silently stop the
    // build stamping itself, which is the failure the row exists to end.
    expect(EAS_COMMIT_ENV_KEY).toBe('EAS_BUILD_GIT_COMMIT_HASH');
  });
});

describe('what the manifest yields', () => {
  it('answers the commit a build published', () => {
    expect(buildCommitIn({ [BUILD_COMMIT_EXTRA_KEY]: 'ee3ddc6' })).toBe('ee3ddc6');
  });

  it('answers nothing where no build published one', () => {
    expect(buildCommitIn(undefined)).toBeNull();
    expect(buildCommitIn({})).toBeNull();
    expect(buildCommitIn({ [BUILD_COMMIT_EXTRA_KEY]: null })).toBeNull();
    // The shape `app.config.ts` writes off a build worker, where the variable is
    // unset. An empty string is not a commit.
    expect(buildCommitIn({ [BUILD_COMMIT_EXTRA_KEY]: '' })).toBeNull();
  });
});
