import {
  type CalendarDay,
  type ForecastReading,
  type GardenSpace,
  lastUsableDate,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';

import { theCardsDayWasAnswered } from './answered-day.js';
import type { WeatherReview } from '../context.js';
import { isTheSameJob } from '../subject.js';

function stillProposed(
  space: GardenSpace,
  task: Task,
  candidates: readonly TaskCandidate[],
): boolean {
  return candidates.some((candidate) => isTheSameJob(space, candidate, task));
}

export function unjustifiedWeatherTasks(review: WeatherReview): readonly Task[] {
  const { space, openTasks, candidates, forecast, today } = review;
  return openTasks.filter(
    (task) =>
      task.weather_dependent &&
      aDayIsLeftAfterToday(task, today) &&
      theCardsDayWasAnswered(task, forecast) &&
      !stillProposed(space, task, candidates),
  );
}

function aDayIsLeftAfterToday(task: Task, today: CalendarDay): boolean {
  return lastUsableDate(task) > today;
}

export function theDayCanBeJudged(forecast: ForecastReading, today: CalendarDay): boolean {
  return forecast.days.on(today) !== undefined;
}
