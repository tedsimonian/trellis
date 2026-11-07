import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  formatMeasurement,
  type DaysToMaturityBasis,
  type MeasurementUnit,
  type Task,
  type TaskCandidate,
  type TaskFamily,
  type UnitPreferences,
} from '@trellis/domain';
import { familyOf, type TaskTechnique, techniqueFor, templateIdOf } from '@trellis/task-engine';

import { measured, words, type TableFigure } from '../ui/figures';
import {
  HOW_DEEP,
  HOW_FAR_APART,
  ONCE_THE_TRUE_LEAVES_OPEN,
  READY_IN,
  THIN_TO,
  daysRange,
  figureRange,
} from './copy';
import { spaceIn, type Season } from '../model/season';
import { batchLine } from './batch';
import { statusKicker, type StatusKicker } from './card';
import { isConfirmation } from './confirmation';
import { windowBar, type WindowBarModel } from './window';

interface Range {
  readonly min: number;
  readonly max: number;
}

const QUALIFIER_JOINER = ', ';

interface FigureSpec {
  readonly question: (family: TaskFamily) => string;
  readonly read: (crop: CropRecord, family: TaskFamily) => Range | null;
  readonly unit: MeasurementUnit | null;
  readonly qualifier: (family: TaskFamily) => string | null;
}

const THINNING_FAMILIES: readonly TaskFamily[] = ['sow.direct', 'sow.succession', 'thin'];

function thins(family: TaskFamily): boolean {
  return THINNING_FAMILIES.includes(family);
}

const MATURITY_ANCHOR: Partial<Record<TaskFamily, DaysToMaturityBasis>> = {
  'sow.direct': 'sowing',
  'sow.indoor': 'sowing',
  'sow.succession': 'sowing',
  transplant: 'transplant',
};

const FIGURES: readonly (readonly [string, FigureSpec])[] = [
  [
    'sowing.sow_depth_mm',
    {
      question: () => HOW_DEEP,
      read: (crop) => crop.sowing.sow_depth_mm,
      unit: 'mm',
      qualifier: () => null,
    },
  ],
  [
    'sowing.sow_spacing_cm',
    {
      question: () => HOW_FAR_APART,
      read: (crop) => crop.sowing.sow_spacing_cm ?? null,
      unit: 'cm',
      qualifier: () => null,
    },
  ],
  [
    'sowing.spacing_in_row_cm',
    {
      question: (family) => (thins(family) ? THIN_TO : HOW_FAR_APART),
      read: (crop) => crop.sowing.spacing_in_row_cm ?? null,
      unit: 'cm',
      qualifier: (family) => (thins(family) ? ONCE_THE_TRUE_LEAVES_OPEN : null),
    },
  ],
  [
    'sowing.days_to_maturity',
    {
      question: () => READY_IN,
      read: (crop, family) =>
        MATURITY_ANCHOR[family] === crop.sowing.days_to_maturity_basis
          ? crop.sowing.days_to_maturity
          : null,
      unit: null,
      qualifier: () => null,
    },
  ],
];

function writeFigure(range: Range, unit: MeasurementUnit | null, units: UnitPreferences): string {
  if (unit === null) return daysRange(range.min, range.max);
  return figureRange(
    formatMeasurement({ value: range.min, unit }, units),
    formatMeasurement({ value: range.max, unit }, units),
  );
}

function figuresFrom(
  cited: readonly string[],
  crop: CropRecord,
  family: TaskFamily,
  units: UnitPreferences,
): readonly TableFigure[] {
  const rows: TableFigure[] = [];
  for (const [path, spec] of FIGURES) {
    if (!cited.includes(path)) continue;
    const range = spec.read(crop, family);
    if (range === null) continue;
    const figure = measured(writeFigure(range, spec.unit, units));
    const qualifier = spec.qualifier(family);
    rows.push({
      name: spec.question(family),
      answer: qualifier === null ? [figure] : [figure, words(`${QUALIFIER_JOINER}${qualifier}`)],
    });
  }
  return rows;
}

const WEATHER_CLAUSE_SLOT = 'connective_weather_clause';

function whyNowFrom(task: Task): string | null {
  const clause = task.slot_values[WEATHER_CLAUSE_SLOT];
  return typeof clause === 'string' ? clause : null;
}

function instructionFrom(task: Task, whyNow: string | null): string {
  return task.instructions
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line !== whyNow)
    .join(' ');
}

export interface TaskDetail {
  readonly task: Task;
  readonly kicker: StatusKicker;
  readonly bar: WindowBarModel | null;
  readonly batch: string | null;
  readonly instruction: string;
  readonly figures: readonly TableFigure[];
  readonly technique: TaskTechnique | null;
  readonly whyNow: string | null;
}

function cropFor(season: Season, candidate: TaskCandidate): CropRecord | null {
  const space = spaceIn(season, candidate.garden_space_id);
  const planting = space?.plantings.find((row) => row.id === candidate.planting_id);
  if (planting === undefined) return null;
  return season.crops.get(planting.crop_slug) ?? null;
}

function candidateFor(season: Season, task: Task): TaskCandidate | null {
  for (const day of season.days) {
    const found = day.released.find((candidate) => candidate.id === task.candidate_id);
    if (found !== undefined) return found;
  }
  return null;
}

function barFor(task: Task, at: Date): WindowBarModel | null {
  return isConfirmation(task) ? null : windowBar(task, at);
}

export function taskDetail(
  season: Season,
  task: Task,
  at: Date,
  units: UnitPreferences,
): TaskDetail {
  const candidate = candidateFor(season, task);
  const crop = candidate === null ? null : cropFor(season, candidate);
  const whyNow = whyNowFrom(task);
  const family = familyOf(templateIdOf(task));
  return {
    task,
    kicker: statusKicker(task, at),
    bar: barFor(task, at),
    batch: batchLine(task, season),
    instruction: instructionFrom(task, whyNow),
    figures:
      candidate === null || crop === null
        ? []
        : figuresFrom(candidate.justification.crop_fields, crop, family, units),
    technique: techniqueFor(templateIdOf(task)),
    whyNow,
  };
}
