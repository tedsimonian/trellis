import type { CalendarDay, TaskCandidate, UnitPreferences } from '@trellis/domain';

import { completions, type AnswerLog, type Completion } from '../model/answer-log';
import { couldNotBeWritten, drawn } from '../model/drawn';
import { candidatesById, type Season } from '../model/season';
import type { DayRow } from './listing';
import {
  nextStepAfter,
  sowDateOf,
  stageLineOf,
  stageMomentOf,
  type StageCrop,
  type StageLine,
  type NextStep,
} from './stage-line';

interface Context {
  readonly season: Season;
  readonly units: UnitPreferences;
  readonly byId: ReadonlyMap<string, TaskCandidate>;
  readonly done: readonly Completion[];
}

interface Subject {
  readonly crop: StageCrop;
  readonly sown: CalendarDay | null;
}

function subjectIn(season: Season, plantingId: string): Subject | null {
  const planting = season.spaces
    .flatMap((space) => space.plantings)
    .find((one) => one.id === plantingId);
  if (planting === undefined) return null;
  const crop = season.crops.get(planting.crop_slug);
  return crop === undefined ? null : { crop, sown: sowDateOf(planting) };
}

function isEarlierPick(
  other: Completion,
  record: Completion,
  plantingId: string,
  byId: ReadonlyMap<string, TaskCandidate>,
): boolean {
  const earlier = byId.get(other.taskId);
  if (other.occurredAt >= record.occurredAt || earlier === undefined) return false;
  return earlier.family === 'harvest' && earlier.planting_id === plantingId;
}

function headlineOf(step: TaskCandidate, units: UnitPreferences): string | null {
  const task = drawn(step, step.window_start, units);
  return couldNotBeWritten(task) ? null : task.headline;
}

function nextStepFor(plantingId: string, after: CalendarDay, context: Context): NextStep | null {
  return nextStepAfter(context.season.days, plantingId, after, (step) =>
    headlineOf(step, context.units),
  );
}

function lineFor(
  record: Completion,
  candidate: TaskCandidate,
  plantingId: string,
  context: Context,
): StageLine | null {
  const firstPick = !context.done.some((other) =>
    isEarlierPick(other, record, plantingId, context.byId),
  );
  const moment = stageMomentOf(candidate, firstPick);
  const subject = subjectIn(context.season, plantingId);
  if (subject === null || moment === null) return null;
  const next =
    moment === 'first-pick' ? null : nextStepFor(plantingId, record.effectiveOn, context);
  return stageLineOf({ moment, ...subject, on: record.effectiveOn, next });
}

function stageOf(rowId: string, context: Context): StageLine | null {
  const record = context.done.find((one) => one.taskId === rowId);
  const candidate = context.byId.get(rowId);
  if (record === undefined || candidate === undefined) return null;
  const plantingId = candidate.planting_id;
  return plantingId === null ? null : lineFor(record, candidate, plantingId, context);
}

export function withStageLines(
  rows: readonly DayRow[],
  season: Season,
  log: AnswerLog,
  units: UnitPreferences,
): readonly DayRow[] {
  const context: Context = { season, units, byId: candidatesById(season), done: completions(log) };
  return rows.map((row) =>
    row.answer === 'done' ? { ...row, stage: stageOf(row.id, context) } : row,
  );
}
