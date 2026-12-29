import {
  frostWasAnswered,
  nightWasAnswered,
  lastUsableDate,
  type ForecastReading,
  type ForecastDay,
  type Task,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';

import { brightness } from '../greenhouse.js';
import { TEMPLATES_BY_ID } from '../templates.js';

type AnswerOnTheDay = (day: ForecastDay) => boolean;

/**
 * Reports whether the row carries a sunshine figure, which a weather row can lack while its
 * temperatures and rainfall are always there.
 */
function sunshineWasAnswered(day: ForecastDay): boolean {
  return brightness(day) !== 'unknown';
}

const FORECAST_ANSWER_BY_FAMILY: Readonly<Record<TaskFamily, AnswerOnTheDay | null>> = {
  'frost.protect': nightWasAnswered,
  harden_off: frostWasAnswered,
  'greenhouse.vent': sunshineWasAnswered,
  'heat.protect': null,
  'water.outdoor': null,
  'water.indoor': null,
  'water.greenhouse': null,
  'sow.indoor': null,
  'sow.direct': null,
  'sow.succession': null,
  pot_on: null,
  transplant: null,
  graft: null,
  thin: null,
  support: null,
  'prune.pinch': null,
  pollinate: null,
  'light.adjust': null,
  'greenhouse.condition': null,
  'greenhouse.read': null,
  harvest: null,
  acquire: null,
  'observe.confirm': null,
  end_of_life: null,
};

/**
 * Reports whether the forecast still answers the task's last usable day. The weather source can go
 * quiet about a night it answered yesterday, and that silence is not a thaw.
 */
export function theCardsDayWasAnswered(task: Task, forecast: ForecastReading): boolean {
  const day = forecast.days.on(lastUsableDate(task));
  if (day === undefined) return false;
  const family = TEMPLATES_BY_ID.get(task.template_id)?.family;
  const wasAnswered = family === undefined ? null : FORECAST_ANSWER_BY_FAMILY[family];
  return wasAnswered === null || wasAnswered(day);
}

export function speaksForTheCandidatesDay(
  task: Task,
  candidate: TaskCandidate,
  forecast: ForecastReading,
): boolean {
  if (!task.weather_dependent) return true;
  if (lastUsableDate(task) === lastUsableDate(candidate)) return true;
  return theCardsDayWasAnswered(task, forecast);
}
