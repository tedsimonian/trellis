export const COULD_NOT_START_HEADING = 'I could not start';

export const COULD_NOT_START_SENTENCE =
  'Nothing in your garden has been lost. Closing this and opening it again is worth trying. What is below is for whoever looks after the app.';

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
