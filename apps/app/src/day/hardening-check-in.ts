import type { Task } from '@trellis/domain';
import { hardeningCheckInOffersPlanted, isHardeningCheckIn } from '@trellis/task-engine';

import { HARDENING_CHECK_IN } from './copy';

const IN_THE_GROUND_SUFFIX = '_bed';

export interface HardeningCheckIn {
  readonly plantedLabel: string | null;
}

function plantedLabelOf(task: Task): string | null {
  if (!hardeningCheckInOffersPlanted(task.template_id)) return null;
  return task.template_id.endsWith(IN_THE_GROUND_SUFFIX)
    ? HARDENING_CHECK_IN.alreadyInTheGround
    : HARDENING_CHECK_IN.alreadyOutside;
}

export function hardeningCheckInOf(task: Task): HardeningCheckIn | null {
  return isHardeningCheckIn(task.template_id) ? { plantedLabel: plantedLabelOf(task) } : null;
}

export function alreadyPlantedAnswerOf(templateId: string): string {
  return templateId.endsWith(IN_THE_GROUND_SUFFIX)
    ? HARDENING_CHECK_IN.answeredInTheGround
    : HARDENING_CHECK_IN.answeredOutside;
}
