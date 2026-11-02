// Removes `extra.buildCommit` from the fingerprint and nothing else: decisions/0068.

/** `@expo/fingerprint`'s id for the hashed copy of the evaluated app config. */
const EXPO_CONFIG_SOURCE_ID = 'expoConfig';

// Node loads this file with no transpiler, so this copies `BUILD_COMMIT_EXTRA_KEY` in `src/device/build-identity.ts`.
const BUILD_COMMIT_EXTRA_KEY = 'buildCommit';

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
