import type { AnswerLog } from '../model/answer-log';

const COMPLETIONS_BEFORE_ASKING = 1;

function hasEarnedTheQuestion(log: AnswerLog): boolean {
  const completed = log.filter((record) => record.answer === 'done');
  return completed.length >= COMPLETIONS_BEFORE_ASKING;
}

export type PermissionState = 'unknown' | 'granted' | 'denied';

// A second denial on Android is recorded as permanent and the system stops showing the dialog, so an ask spent early cannot be spent again. https://developer.android.com/training/permissions/requesting
export function shouldAskNow(
  log: AnswerLog,
  permission: PermissionState,
  askedBefore: boolean,
): boolean {
  if (askedBefore || permission !== 'unknown') return false;
  return hasEarnedTheQuestion(log);
}
