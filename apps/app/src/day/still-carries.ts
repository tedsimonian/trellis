import type { Task } from '@trellis/domain';

import { jobKey } from '../model/job-key';
import { candidatesById, type Season } from '../model/season';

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
