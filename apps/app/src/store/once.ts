import type { CalendarDay, GardenSpace, TaskCandidate } from '@trellis/domain';
import { REPEAT_BY_FAMILY } from '@trellis/domain';
import { plantingAfterOneTimeJob } from '@trellis/task-engine';

import { fromCompletions, type Season } from '../model/season';
import type { WireSeededSeason } from '../model/wire-season';
import type { AnswerLog } from '../model/answer-log';
import { withPlantingsMapped, withSpacesMapped } from '../model/unchanged';

export interface OneTimeJob {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly templateId: string;
  readonly on: CalendarDay;
}

function oneTimeJobBehind(candidate: TaskCandidate, on: CalendarDay): OneTimeJob | null {
  const { garden_space_id: spaceId, planting_id: plantingId, template_id: templateId } = candidate;
  if (plantingId === null) return null;
  if (REPEAT_BY_FAMILY[candidate.family] !== 'once_per_planting') return null;
  return { spaceId, plantingId, templateId, on };
}

export function oneTimeJobsFrom(season: Season, log: AnswerLog): readonly OneTimeJob[] {
  return fromCompletions(season, log, oneTimeJobBehind);
}

function withJobDone(space: GardenSpace, job: OneTimeJob): GardenSpace {
  if (space.id !== job.spaceId) return space;
  return withPlantingsMapped(space, (planting) =>
    planting.id === job.plantingId
      ? plantingAfterOneTimeJob(planting, job.templateId, job.on)
      : planting,
  );
}

export function withOneTimeJobs(
  wire: WireSeededSeason,
  jobs: readonly OneTimeJob[],
): WireSeededSeason {
  return jobs.reduce<WireSeededSeason>(
    (carried, job) => withSpacesMapped(carried, (space) => withJobDone(space, job)),
    wire,
  );
}
