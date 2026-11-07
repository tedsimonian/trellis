import { lastUsableDate, taskWindowState, type Task } from '@trellis/domain';
import { familyOf, templateIdOf } from '@trellis/task-engine';

import { calendarDayAndShortMonth, shortWeekdayName } from '../model/calendar';
import { statusRole, type StatusRole } from '../day/card';
import { deadlineChip } from '../day/copy';
import { weatherTag } from '../day/weather';
import { daysLeft } from '../day/window';
import { CHIP_VERB_BY_FAMILY, LATE } from './copy';

export interface Need {
  readonly role: StatusRole;
  readonly word: string;
}

export function needOf(task: Task, at: Date): Need {
  const role = statusRole(task, at);
  if (taskWindowState(task, at) === 'overdue') return { role, word: LATE };
  const tag = weatherTag(task);
  if (tag !== null) return { role, word: tag.word };
  const last = lastUsableDate(task);
  return {
    role,
    word: deadlineChip(
      {
        days: daysLeft(task, at),
        weekday: shortWeekdayName(last),
        date: calendarDayAndShortMonth(last),
      },
      CHIP_VERB_BY_FAMILY[familyOf(templateIdOf(task))],
    ),
  };
}

const PRESSURE_ORDER: readonly StatusRole[] = ['cold', 'late', 'due', 'growth', 'rest'];

export function pressureRank(role: StatusRole): number {
  return PRESSURE_ORDER.indexOf(role);
}

export function outranks(candidate: Need, held: Need): boolean {
  return pressureRank(candidate.role) < pressureRank(held.role);
}

export function needsByPlanting(tasks: readonly Task[], at: Date): ReadonlyMap<string, Need> {
  const needs = new Map<string, Need>();
  for (const task of tasks) {
    const plantingId = task.planting_id;
    if (plantingId === null) continue;
    const need = needOf(task, at);
    const held = needs.get(plantingId);
    if (held === undefined || outranks(need, held)) needs.set(plantingId, need);
  }
  return needs;
}
