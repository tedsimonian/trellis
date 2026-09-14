import type { Task } from '@trellis/domain';

import { jobKey } from './day';
import { candidatesById, type Season } from './season';

/**
 * Which job on the day one pushed screen was opened on.
 *
 * Two screens are pushed over the day and both can be left standing on a job the
 * day no longer carries: the app's one clock reads again when the app comes back
 * to the gardener's hand and when the phone's calendar turns over, and either
 * one rebuilds the day underneath. The task detail view was the first, and the
 * screen that asks where a plant was moved to is the second, so the reading
 * moved out of `screens/task-detail-screen.tsx` on 24 August 2026 rather than
 * being written a second time: two readings of one day are two chances for the
 * two screens to disagree about whether the work is still being asked for.
 *
 * Pure, which is the split every surface in this app keeps.
 */

/**
 * The job the day is still asking for that a screen was opened on, or null.
 *
 * **The card behind the null makes a claim about the day, so the question asked
 * here has to be a question about the day.** Its sentence is "the day I am
 * holding now does not carry it", and anything narrower than the day makes that
 * false while the day behind the screen is still handing the gardener the job:
 * the stage is only the first unanswered job, the stack behind the stage is
 * capped at `DAY_MAX_CARDS` in `day/day.ts`, and a candidate identifier is
 * keyed on the day the engine generated it. Each of those is a cheaper check,
 * and none of them answers the question the sentence asks.
 *
 * So the two things it reads are the two the repository already owns for those
 * questions. `jobsOn` in `day/day.ts` is what a day is still asking for, ordered
 * and uncapped and with both readings of the answer log already taken; the day
 * hands it down through `useDay` rather than a screen assembling a second
 * reading of one day. `jobKey` is what tells one job from another across days,
 * which the counted line and the season sheet already read, so a job re-issued
 * tomorrow morning under a new identifier is recognised as the same work.
 *
 * A season that no longer holds the opened identifier at all has no key to
 * compare against, and the honest answer there is that the day has moved on.
 *
 * @param season - The season the day was built from.
 * @param openJobs - Every job that day is still asking for.
 * @param taskId - The job the card handed over.
 * @returns The day's own reading of that job, or null.
 */
export function theDayStillCarries(
  season: Season,
  openJobs: readonly Task[],
  taskId: string,
): Task | null {
  const opened = candidatesById(season).get(taskId);
  if (opened === undefined) return null;
  const key = jobKey(opened);
  return openJobs.find((task) => jobKey(task) === key) ?? null;
}
