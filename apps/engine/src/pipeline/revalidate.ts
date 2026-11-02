import {
  type CalendarDay,
  type ForecastReading,
  type GardenSpace,
  lastUsableDate,
  type StatusReason,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';
import {
  TEMPLATES_BY_ID,
  frostNightHasGone,
  supersededWeatherTasks,
  supersessionsHonoured,
  unjustifiedWeatherTasks,
  type HeldCandidate,
} from '@trellis/task-engine';

const UNSTATED_REASON = 'the weather that justified it has changed';

const SUPERSEDED_REASON = 'the forecast moved, so a newer warning names the night';

export interface Cancellation {
  readonly task: Task;
  readonly detail: string;
  readonly said: string;
  readonly statusReason: Extract<StatusReason, 'precondition_false' | 'superseded_by_new_task'>;
}

function knownFamilyOf(templateId: string): string | null {
  return TEMPLATES_BY_ID.get(templateId)?.family ?? null;
}

function firstBySentence(holds: readonly HeldCandidate[]): HeldCandidate | null {
  // `localeCompare` reads the machine's own locale data, so two hosts could order these differently.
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

export function revalidate(
  space: GardenSpace,
  openTasks: readonly Task[],
  candidates: readonly TaskCandidate[],
  held: readonly HeldCandidate[],
  forecast: ForecastReading,
  at: Date,
  today: CalendarDay,
): readonly Cancellation[] {
  // East of UTC+5 the UTC end of the frosty day is still ahead at five in the garden's morning.
  const stillOpen = openTasks.filter(
    (task) => task.window_end.getTime() >= at.getTime() && !frostNightHasGone(task, today),
  );
  const lost = unjustifiedWeatherTasks(space, stillOpen, candidates, forecast, today);
  const known = stillOpen.filter((task) => knownFamilyOf(task.template_id) !== null);
  const superseded = supersededWeatherTasks(space, known, candidates, forecast);
  return [
    ...lost.map((task) => ({
      task,
      ...wordsFor(task, held),
      statusReason: 'precondition_false' as const,
    })),
    ...superseded.map((task) => ({
      task,
      detail: SUPERSEDED_REASON,
      said: SUPERSEDED_REASON,
      statusReason: 'superseded_by_new_task' as const,
    })),
  ];
}

export function supersededTasks(proposals: readonly Cancellation[]): readonly Task[] {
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
