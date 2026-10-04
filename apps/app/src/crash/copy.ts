export const COULD_NOT_START_HEADING = "Trellis couldn't start";

export const COULD_NOT_START_SENTENCE =
  'Your garden is safe. Close the app and open it again. The details below are for support.';

export const WHAT_STOPPED_IT = 'What stopped it';

export const WHERE_IT_STOPPED = 'Where it stopped';

export const NO_STACK_RECORDED = 'Nothing was recorded about where it stopped.';

export const THIS_BUILD = 'This build';

const NO_BUILD_NUMBER = 'no build number on this copy';

const NO_COMMIT = 'No commit recorded';

const SHORT_COMMIT_LENGTH = 7;

export function buildLine(versionCode: string | null): string {
  return versionCode === null ? NO_BUILD_NUMBER : `Build ${versionCode}`;
}

export function commitLine(commit: string | null): string {
  return commit === null ? NO_COMMIT : `From commit ${commit.slice(0, SHORT_COMMIT_LENGTH)}`;
}
