import type { ColorRole } from '@trellis/design-tokens';
import { taskWindowState, type Task, type TaskFamily } from '@trellis/domain';
import { familyOf, templateIdOf } from '@trellis/task-engine';

import { questionAbout } from './confirmation';
import { DID_YOU_DO_THIS, isNoRushFamily } from './copy';
import { weatherTag } from './weather';
import { CLOSING_FROM_SPENT_SHARE, deadlinePhrase, overdueSentence, spentShare } from './window';

type CardStatus = 'late' | 'frost' | 'heat' | 'closing' | 'routine' | 'unconfirmed';

export type StatusRole = 'late' | 'cold' | 'due' | 'growth' | 'rest';

const STATUS_HUE: Readonly<Record<CardStatus, StatusRole>> = {
  late: 'late',
  frost: 'cold',
  heat: 'cold',
  closing: 'due',
  routine: 'growth',
  unconfirmed: 'rest',
};

export const STATUS_BASE_ROLE: Readonly<Record<StatusRole, ColorRole>> = {
  late: 'status.late.base',
  cold: 'status.cold.base',
  due: 'status.due.base',
  growth: 'status.growth.base',
  rest: 'status.rest.base',
};

export const STATUS_INK_ROLE: Readonly<Record<StatusRole, ColorRole>> = {
  late: 'status.late.ink',
  cold: 'status.cold.ink',
  due: 'status.due.ink',
  growth: 'status.growth.ink',
  rest: 'status.rest.ink',
};

function weatherStatus(task: Task): CardStatus | null {
  const tag = weatherTag(task);
  if (tag === null) return null;
  return tag.frost ? 'frost' : 'heat';
}

function cardStatus(task: Task, at: Date): CardStatus {
  if (questionAbout(task) === 'job') return 'unconfirmed';
  if (taskWindowState(task, at) === 'overdue') return 'late';
  const weather = weatherStatus(task);
  return weather ?? paceStatus(task, at);
}

function paceStatus(task: Task, at: Date): CardStatus {
  if (isNoRushFamily(familyOf(templateIdOf(task)))) return 'routine';
  return spentShare(task, at) >= CLOSING_FROM_SPENT_SHARE ? 'closing' : 'routine';
}

export function statusRole(task: Task, at: Date): StatusRole {
  return STATUS_HUE[cardStatus(task, at)];
}

type JobMark = 'leaf' | 'seed' | 'bag' | 'drop' | 'basket' | 'eye';

export type StatusMark = 'alert' | 'frost' | 'heat' | 'clock' | 'question' | JobMark;

const JOB_MARK: Readonly<Partial<Record<TaskFamily, JobMark>>> = {
  'sow.direct': 'seed',
  'sow.indoor': 'seed',
  'sow.succession': 'seed',
  acquire: 'bag',
  'water.outdoor': 'drop',
  'water.indoor': 'drop',
  'water.greenhouse': 'drop',
  harvest: 'basket',
  'greenhouse.read': 'eye',
};

const STATUS_MARK: Readonly<Record<CardStatus, StatusMark>> = {
  late: 'alert',
  frost: 'frost',
  heat: 'heat',
  closing: 'clock',
  routine: 'leaf',
  unconfirmed: 'question',
};

export interface StatusKicker {
  readonly phrase: string;
  readonly mark: StatusMark;
  readonly role: StatusRole;
}

export function statusKicker(task: Task, at: Date): StatusKicker {
  const status = cardStatus(task, at);
  const mark =
    status === 'routine' ? (JOB_MARK[familyOf(templateIdOf(task))] ?? 'leaf') : STATUS_MARK[status];
  const role = STATUS_HUE[status];
  if (status === 'unconfirmed') return { phrase: DID_YOU_DO_THIS, mark, role };
  if (status === 'late') return { phrase: overdueSentence(task, at), mark, role };
  return { phrase: deadlinePhrase(task, at), mark, role };
}
