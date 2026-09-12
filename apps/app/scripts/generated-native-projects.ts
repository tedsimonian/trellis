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
 * **Today's arithmetic makes nothing of it, and that was measured rather than
 * assumed.** `@expo/fingerprint` resolves the project as managed exactly
 * because the native directory is gitignored, and a managed project has
 * `android/**\/*` appended to its own ignore paths, so the directory hashes to
 * null and contributes nothing. Measured on 24 August 2026 against
 * `@expo/fingerprint@0.20.9`: the hash was `805482b4` before an
 * `expo prebuild --platform android` and `805482b4` after it, with and without
 * the ignore paths eas-cli adds for a managed workflow, and the single
 * difference between the two readings was `added dir android hash=null`. A
 * source carrying a null hash still appears in a fingerprint diff and is
 * skipped by the hasher, so it can be the only line of a diff and still not be
 * what moved the runtime version.
 *
 * That matters for the next person reading a mismatch: build
 * `72715cc3-1b09-47dd-94e4-eaa7c273c545` failed on `Runtime version mismatch`
 * on 22 August 2026 and its diff named this directory, and on these figures
 * this directory cannot have been what differed. Whatever really differed was
 * something hashed on one side and absent on the other, and there are two
 * candidates for it. The first has since been measured and fixed:
 * `extra.buildCommit` reached the fingerprint, so a value only an EAS build
 * worker sets sat inside the identity the build was checked against, and
 * `docs/eas-fingerprint-and-the-build-commit-2026-09-13.md` is the reading. The
 * app config at this build's own commit does publish the commit into `extra`,
 * so that cause was live here too. The second is still a hypothesis:
 * `app.config.ts` builds the resolved Expo config from the repository `.env`,
 * which is gitignored and so reaches no worker, on EAS the same values come
 * from the `preview` environment instead, and `pnpm app:env:push` is what keeps
 * the two halves the same. Nothing has measured this build's own fingerprint,
 * so neither candidate is settled for it.
 *
 * Nothing here deletes anything. Running a prebuild to read the config it
 * produces is a reasonable thing to do, and a publish command that quietly
 * threw that work away would be a worse surprise than the one it replaces. The
 * refusal says what is in the way and what removes it, and the person decides.
 */

/**
 * The directories `expo prebuild` writes, in the order the refusal lists them.
 *
 * `ios` is here even though iOS is deferred per plan section 2.5, because
 * `expo prebuild` with no `--platform` writes both and the fingerprint reads
 * both.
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
export const FINGERPRINTED_EAS_COMMANDS = ['build', 'update'] as const;

/** Where `apps/app` sits, from the repository root, for the messages below. */
const APP_DIR_FROM_REPO_ROOT = 'apps/app';

/**
 * Writes the refusal, once it has been decided that there is one.
 *
 * @param command - The EAS command that was asked for.
 * @param present - The generated directories that are on disk, non-empty.
 * @returns The whole message, ready to print.
 */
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
 * Pure, so the whole rule is testable without a filesystem and without EAS.
 *
 * @param easArgs - The arguments the wrapper was given, EAS's own command first.
 * @param present - Which of {@link GENERATED_NATIVE_PROJECT_DIRS} exist on disk.
 * @returns The refusal to print, or null when the command may run.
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
