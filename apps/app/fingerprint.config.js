// The one field the EAS runtime version is not taken over.
//
// `app.config.ts` asks for `runtimeVersion.policy: 'fingerprint'`, so the
// runtime version is a hash over the evaluated app config and the native inputs
// beside it. Two machines take that hash: whichever one starts a build, and the
// EAS worker that runs it. EAS compares them at `CONFIGURE_EXPO_UPDATES` and
// errors the whole build where they differ, so anything a starting machine
// cannot know is a build that refuses itself.
//
// `extra.buildCommit` is exactly that. It is read from
// `EAS_BUILD_GIT_COMMIT_HASH`, which EAS sets on its own workers and nowhere
// else: eas-cli names that variable nowhere in its own source and hands the
// config evaluation only the build profile's environment, so a developer's
// machine hashed a config with no commit in it and the worker hashed one with
// the commit in it. Two internal builds errored on that, and the reading is
// `docs/eas-fingerprint-and-the-build-commit-2026-09-13.md`.
//
// This removes that one field and nothing else. `@expo/fingerprint` publishes
// an `ExpoConfigExtraSection` skip that would drop the whole `extra` block in
// one line, and it is deliberately not used: `extra` also carries the EAS
// project id and the whole public environment, and a block nothing hashes is a
// block the next field added to it escapes through in silence. The hook below
// is the narrow way to say it, and the field's own name is the only thing that
// leaves the hash.
//
// The two literals are `@expo/fingerprint`'s own name for the evaluated config
// and this app's own name for the field. `BUILD_COMMIT_EXTRA_KEY` in
// `src/build-identity.ts` is where the second is really declared, and it cannot
// be imported here because Node loads this file with no transpiler, so
// `fingerprint-off-the-build-worker.test.ts` holds the two against each other
// as well as proving the removal itself over the real fingerprint.

/** `@expo/fingerprint`'s id for the hashed copy of the evaluated app config. */
const EXPO_CONFIG_SOURCE_ID = 'expoConfig';

/** The key `app.config.ts` publishes the commit under, and the only one removed. */
const BUILD_COMMIT_EXTRA_KEY = 'buildCommit';

/**
 * Drops the build commit out of the hashed app config, and changes nothing else.
 *
 * Called once per hashed source. A file arrives in chunks and is handed back
 * untouched, ending with the null chunk the stream closes on; the evaluated app
 * config arrives whole, as one JSON string, which is what makes a field of it
 * something this can name.
 *
 * @param {{ type: string, id?: string, filePath?: string }} source - Which source is being hashed.
 * @param {Buffer | string | null} chunk - This piece of it, or null at the end of a file.
 * @returns {Buffer | string | null} What to hash in its place.
 */
function withoutTheBuildCommit(source, chunk) {
  if (source.type !== 'contents' || source.id !== EXPO_CONFIG_SOURCE_ID) {
    return chunk;
  }
  // Parsed rather than edited as text, so a field that happens to appear inside
  // some other value cannot be what gets removed. A throw here is the right
  // answer and not a hazard: this source is JSON by construction, and a silent
  // pass-through would put the defect back intermittently.
  const config = JSON.parse(chunk.toString('utf8'));
  delete config.extra?.[BUILD_COMMIT_EXTRA_KEY];
  return JSON.stringify(config);
}

module.exports = {
  fileHookTransform: withoutTheBuildCommit,

  // Read by `fingerprint-off-the-build-worker.test.ts` and by nothing else.
  // `@expo/fingerprint` takes only the keys it declares and ignores this one,
  // which is what lets the test hold this file's copy of the field name against
  // the one `src/build-identity.ts` declares.
  buildCommitExtraKey: BUILD_COMMIT_EXTRA_KEY,
};
