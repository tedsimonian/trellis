/**
 * The directories continuous native generation writes, and the reason nothing
 * publishes from EAS while one of them is on disk.
 *
 * `apps/app/.gitignore` keeps `android` and `ios` out of git, because
 * `app.config.ts` is the source of truth for the native side and a copy in git
 * is a copy that drifts. So an archive EAS is sent can never hold one, while
 * the working tree this machine reads a fingerprint from can, and
 * `runtimeVersion.policy` is `fingerprint`. That is a working tree publishing
 * under a reading taken of something EAS never saw, which is a thing to refuse
 * whatever today's arithmetic makes of it.
 *
 * **Today's arithmetic makes nothing of it.** `@expo/fingerprint` resolves the
 * project as managed exactly because the native directory is gitignored, and a
 * managed project has `android/**\/*` appended to its own ignore paths, so the
 * directory hashes to null and contributes nothing. A source carrying a null
 * hash still appears in a fingerprint diff and is skipped by the hasher, so it
 * can be the only line of a diff and still not be what moved the runtime
 * version.
 *
 * That matters for the next person reading a mismatch: a diff naming this
 * directory is not what differed. Whatever really differed was something hashed
 * on one side and absent on the other, and there are two candidates for it.
 * `extra.buildCommit` is one, and `fingerprint.config.js` takes it back out of
 * the hash for exactly this reason. The other is that `app.config.ts` builds the
 * resolved Expo config from the repository `.env`, which is gitignored and so
 * reaches no worker, while on EAS the same values come from the `preview`
 * environment instead, and `pnpm app:env:push` is what keeps the two halves the
 * same.
 *
 * Nothing here deletes anything. Running a prebuild to read the config it
 * produces is a reasonable thing to do, and a publish command that quietly
 * threw that work away would be a worse surprise than the one it replaces. The
 * refusal says what is in the way and what removes it, and the person decides.
 */

/**
 * The directories `expo prebuild` writes, in the order the refusal lists them.
 *
 * `ios` is here even though iOS is deferred, because `expo prebuild` with no
 * `--platform` writes both and the fingerprint reads both.
 */
export const GENERATED_NATIVE_PROJECT_DIRS = ['android', 'ios'] as const;

/**
 * The EAS commands that read a runtime version off this machine's working tree.
 *
 * `build` is one: EAS recomputes the fingerprint on the worker, compares it
 * with the one sent from here, and refuses the whole build when they differ.
 *
 * `update` is the quieter one and is the reason this list is not just `build`.
 * Nothing recomputes an update's runtime version, so an update publishes under
 * whatever this machine read and every installed app that disagrees simply
 * never sees it.
 *
 * `workflow:run` is deliberately absent. That command starts the pipeline on
 * EAS, where every reading is taken of one tree, so it cannot disagree with
 * itself. Every other EAS command is absent because it reads no fingerprint at
 * all, and refusing `eas credentials` because a directory exists would be a
 * guard that costs more than the fault it prevents.
 */
const FINGERPRINTED_EAS_COMMANDS = ['build', 'update'] as const;

/** Where `apps/app` sits, from the repository root, for the messages below. */
const APP_DIR_FROM_REPO_ROOT = 'apps/app';

/** Writes the refusal, once it has been decided that there is one. */
function refusalText(command: string, present: readonly string[]): string {
  const paths = present.map((dir) => `${APP_DIR_FROM_REPO_ROOT}/${dir}`);
  return [
    `Refusing \`eas ${command}\`: a generated native project is on disk.`,
    '',
    ...paths.map((each) => `  ${each}`),
    '',
    '`expo prebuild` writes these and git ignores them, so EAS is sent a copy',
    'of this project without them while the runtime version is read here from a',
    'copy with them. Publishing under a reading of something EAS never saw is',
    'the thing being refused, so nothing is deleted for you.',
    '',
    'Delete them and run this again:',
    '',
    `  rm -rf ${paths.join(' ')}`,
  ].join('\n');
}

/**
 * Decides whether an EAS command may run, given what is on disk.
 *
 * Pure, so the whole rule can be exercised without a filesystem and without
 * EAS. `easArgs` carries EAS's own command first.
 */
export function easRefusal(easArgs: readonly string[], present: readonly string[]): string | null {
  if (present.length === 0) {
    return null;
  }
  const command = easArgs[0] ?? '';
  const fingerprinted: readonly string[] = FINGERPRINTED_EAS_COMMANDS;
  if (!fingerprinted.includes(command)) {
    return null;
  }
  return refusalText(command, present);
}
