import {
  type CalendarDay,
  type JobDone,
  type Planting,
  REPEAT_BY_FAMILY,
  type TaskFamily,
  withJobDone,
} from '@trellis/domain';

import { TEMPLATES_BY_ID } from './templates.js';

function familyRecordedBy(row: Pick<JobDone, 'template_id'>): TaskFamily | null {
  return TEMPLATES_BY_ID.get(row.template_id)?.family ?? null;
}

export function oneTimeJobIsDone(planting: Planting, family: TaskFamily): boolean {
  if (REPEAT_BY_FAMILY[family] !== 'once_per_planting') return false;
  return planting.jobs_done.some((row) => familyRecordedBy(row) === family);
}

export function plantingAfterOneTimeJob(
  planting: Planting,
  templateId: string,
  on: CalendarDay,
): Planting {
  const family = familyRecordedBy({ template_id: templateId });
  if (family === null || REPEAT_BY_FAMILY[family] !== 'once_per_planting') return planting;
  return withJobDone(planting, templateId, on);
}
