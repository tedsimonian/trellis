import type { TaskCandidate } from '@trellis/domain';
import { workGroupOf } from '@trellis/task-engine';

export type JobKeyInput = Pick<TaskCandidate, 'template_id' | 'planting_id' | 'garden_space_id'>;

export function jobKey(job: JobKeyInput): string {
  return `${workGroupOf(job.template_id)}|${job.planting_id ?? job.garden_space_id}`;
}
