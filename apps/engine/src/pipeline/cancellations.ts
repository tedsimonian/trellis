import { type GardenSpace, lastUsableDate, type StatusReason, type Task } from '@trellis/domain';
import {
  TEMPLATES_BY_ID,
  supersessionsHonoured,
  type HeldCandidate,
  type JudgedDay,
} from '@trellis/task-engine';
import { SUPERSEDED_REASON, UNSTATED_REASON } from '../copy.js';

export interface Cancellation {
  readonly task: Task;
  readonly detail: string;
  readonly said: string;
  readonly statusReason: Extract<StatusReason, 'precondition_false' | 'superseded_by_new_task'>;
}

function knownFamilyOf(templateId: string): string | null {
  return TEMPLATES_BY_ID.get(templateId)?.family ?? null;
}

/**
 * Picks the hold whose reason sorts first by code unit. `localeCompare` would read the host's own
 * locale data, so two hosts could pick differently.
 */
function firstBySentence(holds: readonly HeldCandidate[]): HeldCandidate | null {
  return holds.reduce<HeldCandidate | null>(
    (best, one) => (best === null || one.reason < best.reason ? one : best),
    null,
  );
}

function holdBehind(task: Task, held: readonly HeldCandidate[]): HeldCandidate | null {
  const family = knownFamilyOf(task.template_id);
  const day = lastUsableDate(task);
  const mine = held.filter(
    (candidate) => candidate.planting_id === task.planting_id && candidate.family === family,
  );
  return (
    firstBySentence(mine.filter((candidate) => candidate.about_day === day)) ??
    firstBySentence(mine.filter((candidate) => candidate.about_day === null))
  );
}

function wordsFor(
  task: Task,
  held: readonly HeldCandidate[],
): { readonly detail: string; readonly said: string } {
  const behind = holdBehind(task, held);
  return {
    detail: behind?.reason ?? UNSTATED_REASON,
    said: behind?.said ?? UNSTATED_REASON,
  };
}

export function cancellationsOf(day: JudgedDay): readonly Cancellation[] {
  return [
    ...day.withdrawn.map((task) => ({
      task,
      ...wordsFor(task, day.held),
      statusReason: 'precondition_false' as const,
    })),
    ...day.superseded.map((task) => ({
      task,
      detail: SUPERSEDED_REASON,
      said: SUPERSEDED_REASON,
      statusReason: 'superseded_by_new_task' as const,
    })),
  ];
}

function supersededTasks(proposals: readonly Cancellation[]): readonly Task[] {
  return proposals
    .filter((proposal) => proposal.statusReason === 'superseded_by_new_task')
    .map((proposal) => proposal.task);
}

export function cancellationsToFile(
  space: GardenSpace,
  proposals: readonly Cancellation[],
  released: readonly Task[],
): readonly Cancellation[] {
  const honoured = new Set(
    supersessionsHonoured(space, supersededTasks(proposals), released).map((task) => task.id),
  );
  return proposals.filter(
    (proposal) =>
      proposal.statusReason !== 'superseded_by_new_task' || honoured.has(proposal.task.id),
  );
}
