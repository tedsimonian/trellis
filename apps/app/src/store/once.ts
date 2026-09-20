import type { CalendarDay, GardenSpace, TaskCandidate } from '@trellis/domain';
import { REPEAT_BY_FAMILY } from '@trellis/domain';
import { plantingAfterOneTimeJob } from '@trellis/task-engine';

import { candidatesById, type Season } from '../model/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../model/answer-log';

export interface OneTimeJob {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly templateId: string;
  readonly on: CalendarDay;
}

function oneTimeJobBehind(
  candidate: TaskCandidate | undefined,
  on: CalendarDay,
): OneTimeJob | null {
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, planting_id: plantingId, template_id: templateId } = candidate;
  if (plantingId === null) return null;
  if (REPEAT_BY_FAMILY[candidate.family] !== 'once_per_planting') return null;
  return { spaceId, plantingId, templateId, on };
}

export function oneTimeJobsFrom(season: Season, log: AnswerLog): readonly OneTimeJob[] {
  const byId = candidatesById(season);
  const settled: OneTimeJob[] = [];
  for (const completion of completions(log)) {
    const job = oneTimeJobBehind(byId.get(completion.taskId), completion.effectiveOn);
    if (job !== null) settled.push(job);
  }
  return settled;
}

function settledSpace(space: GardenSpace, job: OneTimeJob): GardenSpace {
  if (space.id !== job.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === job.plantingId
      ? plantingAfterOneTimeJob(planting, job.templateId, job.on)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

export function withOneTimeJobs(
  wire: WireSeededSeason,
  jobs: readonly OneTimeJob[],
): WireSeededSeason {
  return jobs.reduce<WireSeededSeason>((carried, job) => {
    const spaces = carried.spaces.map((space) => settledSpace(space, job));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
