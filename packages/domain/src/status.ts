import type { StatusActor, TaskStatus } from './generated/enums.js';

export type StatusChangeVerdict = 'change' | 'repeat' | 'refused';

export const TERMINAL_TASK_STATUSES: readonly TaskStatus[] = ['completed', 'cancelled', 'expired'];

function isTerminal(status: TaskStatus): boolean {
  return TERMINAL_TASK_STATUSES.includes(status);
}

export function statusChangeVerdict(
  from: TaskStatus,
  to: TaskStatus,
  actor: StatusActor,
): StatusChangeVerdict {
  if (to === 'released' || to === 'pending') return 'refused';
  if (from === to) return 'repeat';
  if (from === 'completed') return 'refused';
  if (!isTerminal(from)) return 'change';
  return to === 'completed' && actor === 'user' ? 'change' : 'refused';
}
