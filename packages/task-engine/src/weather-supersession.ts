import {
  type CalendarDay,
  type ForecastReading,
  type GardenSpace,
  lastUsableDate,
  type Task,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';

import { theCardsDayWasAnswered } from './answered-day.js';
import { isTheSameJob, type JobIdentity } from './subject.js';
import { TEMPLATES, familyOf, templateIdOf } from './templates.js';

const SUPERSEDING_FAMILIES: ReadonlySet<TaskFamily> = new Set<TaskFamily>([
  'frost.protect',
  'heat.protect',
]);

const FROST_FAMILY: TaskFamily = 'frost.protect';

const FROST_TEMPLATE_IDS: ReadonlySet<string> = new Set(
  TEMPLATES.filter((template) => template.family === FROST_FAMILY).map((template) => template.id),
);

export function frostNightHasGone(task: Task, today: CalendarDay): boolean {
  if (!FROST_TEMPLATE_IDS.has(task.template_id)) return false;
  return lastUsableDate(task) < today;
}

export function frostNightIsAfter(task: Task, candidate: TaskCandidate): boolean {
  if (!FROST_TEMPLATE_IDS.has(task.template_id)) return false;
  return lastUsableDate(task) > lastUsableDate(candidate);
}

function namesTheSameEvent(task: Task, candidate: TaskCandidate): boolean {
  return lastUsableDate(task) === lastUsableDate(candidate) && task.urgency === candidate.urgency;
}

function proposalFor(
  space: GardenSpace,
  task: Task,
  candidates: readonly TaskCandidate[],
): TaskCandidate | undefined {
  return candidates.find((candidate) => isTheSameJob(space, candidate, task));
}

export function supersededWeatherTasks(
  space: GardenSpace,
  openTasks: readonly Task[],
  candidates: readonly TaskCandidate[],
  forecast: ForecastReading,
): readonly Task[] {
  return openTasks.filter((task) => {
    const family = familyOf(templateIdOf(task));
    if (!SUPERSEDING_FAMILIES.has(family)) return false;
    if (!theCardsDayWasAnswered(task, forecast)) return false;
    const proposed = proposalFor(space, task, candidates);
    return proposed !== undefined && !namesTheSameEvent(task, proposed);
  });
}

export function supersessionReplacements(
  space: GardenSpace,
  superseded: readonly Task[],
  candidates: readonly TaskCandidate[],
): ReadonlySet<TaskCandidate> {
  const replacements = new Set<TaskCandidate>();
  for (const task of superseded) {
    const proposed = proposalFor(space, task, candidates);
    if (proposed !== undefined) replacements.add(proposed);
  }
  return replacements;
}

export function supersessionsHonoured(
  space: GardenSpace,
  superseded: readonly Task[],
  released: readonly JobIdentity[],
): readonly Task[] {
  return superseded.filter((task) => released.some((job) => isTheSameJob(space, job, task)));
}
