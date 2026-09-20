import type { ColorRole } from '@trellis/design-tokens';
import { lastUsableDate, taskWindowState, type Task } from '@trellis/domain';

import { weekdayName } from '../model/calendar';
import { questionAbout } from './confirmation';
import { NOTHING_WRITTEN_DOWN, deadlineKicker } from './copy';
import { weatherTag } from './weather';
import { CLOSING_FROM_SPENT_SHARE, daysLeft, overdueSentence, spentShare } from './window';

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
  if (weather !== null) return weather;
  return spentShare(task, at) >= CLOSING_FROM_SPENT_SHARE ? 'closing' : 'routine';
}

export function statusRole(task: Task, at: Date): StatusRole {
  return STATUS_HUE[cardStatus(task, at)];
}

export type StatusMark = 'alert' | 'frost' | 'heat' | 'clock' | 'leaf' | 'question';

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
  const mark = STATUS_MARK[status];
  const role = STATUS_HUE[status];
  if (status === 'unconfirmed') return { phrase: NOTHING_WRITTEN_DOWN, mark, role };
  if (status === 'late') return { phrase: overdueSentence(task, at), mark, role };
  const tag = weatherTag(task);
  return {
    phrase: deadlineKicker(
      daysLeft(task, at),
      weekdayName(lastUsableDate(task)),
      tag === null ? null : tag.word,
    ),
    mark,
    role,
  };
}
