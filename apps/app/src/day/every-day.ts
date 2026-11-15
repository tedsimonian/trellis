import { differenceInDays, parseIsoDate, type Planting, type Task } from '@trellis/domain';
import {
  familyOf,
  isHardeningCheckIn,
  plantingIdsWateredBy,
  templateIdOf,
  type TemplateId,
} from '@trellis/task-engine';

import type { Season } from '../model/season';

const FIRST_DAY_TEMPLATE_IDS: ReadonlySet<string> = new Set<TemplateId>([
  'harden_off.first_day',
  'harden_off.first_day_bed',
  'harden_off.first_day_mixed',
  'harden_off.first_day_mixed_bed',
]);

function isHardeningStep(task: Task): boolean {
  return (
    familyOf(templateIdOf(task)) === 'harden_off' &&
    !FIRST_DAY_TEMPLATE_IDS.has(task.template_id) &&
    !isHardeningCheckIn(task.template_id)
  );
}

function isMoreThanADayBehind(planting: Planting, task: Task): boolean {
  return (
    planting.last_hardened_off_on !== undefined &&
    differenceInDays(parseIsoDate(planting.last_hardened_off_on), task.window_start) > 1
  );
}

export function offersEveryDay(task: Task, season: Season | null): boolean {
  if (!isHardeningStep(task) || season === null) return false;
  const ids = new Set(plantingIdsWateredBy(task));
  return season.spaces
    .flatMap((space) => space.plantings)
    .some((planting) => ids.has(planting.id) && isMoreThanADayBehind(planting, task));
}
