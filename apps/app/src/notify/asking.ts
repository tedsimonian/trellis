import type { AnswerLog } from '../record/answers';

/**
 * When the app asks to be allowed to send anything, which is not at launch.
 *
 * The design system is explicit about it: notifications are a runtime
 * permission on Android 13 and up and on every version of iOS, and onboarding
 * is the worst possible place to ask, because nothing has happened yet that
 * would justify it. Trellis asks after the first task is completed, with the
 * reason in front of it, and the reason is a promise this design can actually
 * keep: one message a morning, and one more only if there is a frost.
 *
 * So the whole of the rule is "has this gardener finished anything yet", and it
 * is pure, because the interesting part is the timing rather than the platform
 * call behind it.
 */

/**
 * How many completed jobs it takes before the app asks.
 *
 * One. Not two and not a week: the promise is worth making the moment the
 * gardener has seen the product be useful once, and asking on the second job
 * would put a system dialog in front of somebody who is mid-way through a
 * habit rather than at the end of a first success.
 */
const COMPLETIONS_BEFORE_ASKING = 1;

/**
 * Whether the gardener has finished enough for the question to be earned.
 *
 * A deferral and a decline are not completions. Both are the gardener saying
 * something about a job rather than the product having been useful, and asking
 * off the back of "not today" would be the app taking a shrug as a success.
 *
 * @param log - Everything the gardener has answered.
 * @returns True once the question has been earned.
 */
export function hasEarnedTheQuestion(log: AnswerLog): boolean {
  const completed = log.filter((record) => record.answer === 'done');
  return completed.length >= COMPLETIONS_BEFORE_ASKING;
}

/** What the app knows about being allowed to reach this phone. */
export type PermissionState = 'unknown' | 'granted' | 'denied';

/**
 * Whether now is the moment to ask.
 *
 * Three gates, and the third is the one that keeps the promise honest: the
 * platform shows its dialog once and remembers the answer for ever, so an app
 * that asks again gets nothing and a gardener who said no is not asked twice.
 *
 * @param log - Everything the gardener has answered.
 * @param permission - What the platform last said.
 * @param askedBefore - Whether this app has already put the question up.
 * @returns True where the question should be asked now.
 */
export function shouldAskNow(
  log: AnswerLog,
  permission: PermissionState,
  askedBefore: boolean,
): boolean {
  if (askedBefore || permission !== 'unknown') return false;
  return hasEarnedTheQuestion(log);
}
