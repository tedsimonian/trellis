import type { AnswerLog } from '../record/answers';

const COMPLETIONS_BEFORE_ASKING = 1;

function hasEarnedTheQuestion(log: AnswerLog): boolean {
  const completed = log.filter((record) => record.answer === 'done');
  return completed.length >= COMPLETIONS_BEFORE_ASKING;
}

export type PermissionState = 'unknown' | 'granted' | 'denied';

// Android and iOS show the notification permission dialog once and remember the answer for ever, so a second ask raises nothing.
export function shouldAskNow(
  log: AnswerLog,
  permission: PermissionState,
  askedBefore: boolean,
): boolean {
  if (askedBefore || permission !== 'unknown') return false;
  return hasEarnedTheQuestion(log);
}
