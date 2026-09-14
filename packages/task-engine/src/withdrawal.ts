import {
  lastUsableDate,
  type ForecastReading,
  type GardenSpace,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';

import { theCardsDayWasAnswered } from './answered-day.js';
import { isTheSameJob } from './subject.js';

export function stillProposed(
  space: GardenSpace,
  task: Task,
  candidates: readonly TaskCandidate[],
): boolean {
  return candidates.some((candidate) => isTheSameJob(space, candidate, task));
}

export function unjustifiedWeatherTasks(
  space: GardenSpace,
  openTasks: readonly Task[],
  candidates: readonly TaskCandidate[],
  forecast: ForecastReading,
  today: string,
): readonly Task[] {
  return openTasks.filter(
    (task) =>
      task.weather_dependent &&
      aDayIsLeftAfterToday(task, today) &&
      theCardsDayWasAnswered(task, forecast) &&
      !stillProposed(space, task, candidates),
  );
}

export function aDayIsLeftAfterToday(task: Task, today: string): boolean {
  return lastUsableDate(task) > today;
}

export function theDayCanBeJudged(forecast: ForecastReading, today: string): boolean {
  return forecast.days.on(today) !== undefined;
}
