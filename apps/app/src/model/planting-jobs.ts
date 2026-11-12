import { HARVEST_OBSERVATION_TEMPLATE, stageAssumedBy } from '@trellis/task-engine';
import type { CalendarDay, TaskCandidate, TaskFamily } from '@trellis/domain';

import type { AnswerLog } from './answer-log';
import { candidatesById, type Season } from './season';

export interface DoneJob {
  readonly family: TaskFamily;
  readonly templateId: string;
  readonly on: CalendarDay;
}

export function doneJobsFor(
  season: Season,
  log: AnswerLog,
  plantingId: string,
): readonly DoneJob[] {
  const candidates = candidatesById(season);
  return log.flatMap((record) => {
    if (record.answer !== 'done') return [];
    const candidate: TaskCandidate | undefined = candidates.get(record.taskId);
    if (candidate?.planting_id !== plantingId) return [];
    return [
      { family: candidate.family, templateId: candidate.template_id, on: record.effectiveOn },
    ];
  });
}

export function isHarvestCard(candidate: TaskCandidate): boolean {
  return (
    candidate.family === 'harvest' ||
    candidate.template_id === HARVEST_OBSERVATION_TEMPLATE ||
    stageAssumedBy(candidate.template_id) === 'harvest'
  );
}

export function readyAbout(
  season: Season,
  plantingId: string,
  after: CalendarDay,
): CalendarDay | null {
  for (const day of season.days) {
    if (day.date <= after) continue;
    const ready = day.released.some(
      (candidate) => candidate.planting_id === plantingId && isHarvestCard(candidate),
    );
    if (ready) return day.date;
  }
  return null;
}
