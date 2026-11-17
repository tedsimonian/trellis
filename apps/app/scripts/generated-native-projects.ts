// Why a generated native folder blocks a publish: decisions/0069.
// `expo prebuild` writes both, with no `--platform`, though iOS is deferred.
export const GENERATED_NATIVE_PROJECT_DIRS = ['android', 'ios'] as const;

// Only these publish under a fingerprint read off this machine: decisions/0069.
const FINGERPRINTED_EAS_COMMANDS = ['build', 'update'] as const;

const APP_DIR_FROM_REPO_ROOT = 'apps/app';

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
 * Refuses `eas build` and `eas update` while a generated native project is on disk. `ios` counts
 * though iOS is deferred, because `expo prebuild` writes both.
 *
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
