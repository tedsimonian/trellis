// Removes `extra.buildCommit` from the fingerprint and nothing else: decisions/0068.

/** `@expo/fingerprint`'s id for the hashed copy of the evaluated app config. */
const EXPO_CONFIG_SOURCE_ID = 'expoConfig';

// Node loads this file with no transpiler, so this copies `BUILD_COMMIT_EXTRA_KEY` in `src/device/build-identity.ts`.
const BUILD_COMMIT_EXTRA_KEY = 'buildCommit';

/**
 * Removes `extra.buildCommit` from the hashed app config and nothing else. EAS sets the commit on
 * its workers only, so the fingerprint read here would differ from the worker's and EAS would fail
 * the build. Node loads this file untranspiled, so `BUILD_COMMIT_EXTRA_KEY` copies the one in
 * `src/device/build-identity.ts` and must match it.
 */
function withoutTheBuildCommit(source, chunk) {
  if (source.type !== 'contents' || source.id !== EXPO_CONFIG_SOURCE_ID) {
    return chunk;
  }
  // Parsed, not edited as text; a throw is right because this source is JSON.
  const config = JSON.parse(chunk.toString('utf8'));
  delete config.extra?.[BUILD_COMMIT_EXTRA_KEY];
  return JSON.stringify(config);
}

module.exports = {
  fileHookTransform: withoutTheBuildCommit,
};
