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
import { familyOf, techniqueFor, type TaskTechnique } from '@trellis/task-engine';

import { measured, words, type TableFigure } from '../figures';
import {
  HOW_DEEP,
  HOW_FAR_APART,
  ONCE_THE_TRUE_LEAVES_OPEN,
  READY_IN,
  THIN_TO,
  daysRange,
  figureRange,
  jobPrimaryLabel,
} from './copy';
import { spaceIn, type Season } from './season';
import { windowBar, type WindowBar } from './window';

/**
 * The task detail view, as a value.
 *
 * The screen behind a card, and the only surface in the product allowed to be
 * long. The card says the one thing to do; this says exactly how to do it, with
 * every figure the crop record holds behind that job.
 *
 * **Every figure is read, never chosen.** The table below is built from the
 * task's own justification: `crop_fields` is the list of dotted paths the
 * generator cited when it decided this job existed, and each one that names a
 * dimension becomes a row. There is no second list of what a template ought to
 * show, because a second list is a thing that drifts away from the first. A
 * template that cites three of the four questions draws three rows, and the row
 * it cannot answer is absent rather than estimated.
 *
 * **The order is fixed** and it is this file's rather than the justification's.
 * A gardener who opened this screen has one question, and the questions run in
 * the order the work does: how deep, how far apart, what it is thinned to, how
 * long until it is worth picking. A citation list is written in the order the
 * rule happened to reason in, and the screen must not reorder itself with it.
 */

/** A range as the crop schema carries one: two ends, in the source's own unit. */
interface Range {
  readonly min: number;
  readonly max: number;
}

/**
 * What joins a qualifier to the figure it follows.
 *
 * The card writes the two as one phrase, so the comma belongs to the answer
 * rather than to the component drawing it: `ui/figures-table.tsx` states runs
 * and never punctuates between them.
 */
const QUALIFIER_JOINER = ', ';

/**
 * One figure the detail view knows how to draw, keyed by the path that cites it.
 *
 * `read` returns null for a field the record does not carry and for one that is
 * not true of this job, which is how an optional figure stays absent rather than
 * becoming a zero and how a figure counted from a different point stays off the
 * screen. Both take the family, because one field answers two different
 * questions: the standing spacing is what a direct-sown row is thinned to and
 * what a transplanted one is set out at, and the schema says so where it
 * declares the field.
 */
interface FigureSpec {
  readonly question: (family: TaskFamily) => string;
  readonly read: (crop: CropRecord, family: TaskFamily) => Range | null;
  readonly unit: MeasurementUnit | null;
  readonly qualifier: (family: TaskFamily) => string | null;
}

/**
 * The families that reach the standing spacing by taking seedlings out of a row.
 *
 * Everything else that cites the same field reaches it by setting plants that
 * far apart in the first place, and asking a gardener planting out to "thin to"
 * a distance is asking them to pull up plants they have just put in.
 */
const THINNING_FAMILIES: readonly TaskFamily[] = ['sow.direct', 'sow.succession', 'thin'];

/** Whether this job gets to its spacing by thinning. */
function thins(family: TaskFamily): boolean {
  return THINNING_FAMILIES.includes(family);
}

/**
 * The point each job starts counting from, for the families that put a plant in
 * the ground.
 *
 * `days_to_maturity` is a span rather than a date, and the crop schema states
 * which point it is a span from: `sowing` counts from the seed going in and
 * `transplant` from the plant being set out. So "Ready in" is only true on the
 * job that happens at that point, and a family absent from this map never draws
 * the row. A crop sown indoors whose record counts from transplanting is the
 * case this exists for: the seed goes in months before the clock the figure
 * describes starts running, and stating it on the sowing job would tell a
 * gardener the crop is ready long before it is.
 */
const MATURITY_ANCHOR: Partial<Record<TaskFamily, DaysToMaturityBasis>> = {
  'sow.direct': 'sowing',
  'sow.indoor': 'sowing',
  'sow.succession': 'sowing',
  transplant: 'transplant',
};

/**
 * Every dimension the detail view can draw, in the order it draws them.
 *
 * Four, because four is what the crop schema's sowing group publishes as a
 * figure a gardener acts on. A path not in here is still a citation and still
 * justifies the task; it is simply not a number with a unit, which is what this
 * table is.
 */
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
      // Days are the same word in both unit systems, so this one figure does not
      // go through the conversion layer. `null` is what says so.
      unit: null,
      qualifier: () => null,
    },
  ],
];

/** One figure, written out. */
function writeFigure(range: Range, unit: MeasurementUnit | null, units: UnitPreferences): string {
  if (unit === null) return daysRange(range.min, range.max);
  return figureRange(
    formatMeasurement({ value: range.min, unit }, units),
    formatMeasurement({ value: range.max, unit }, units),
  );
}

/**
 * The rows the table draws, out of the fields the justification cites.
 *
 * @param cited - The dotted paths the generator recorded on the candidate.
 * @param crop - The curated record those paths point into.
 * @param family - Which kind of job this is, which decides two of the questions.
 * @param units - The gardener's two unit settings.
 * @returns The rows, in the catalogue's order.
 */
export function figuresFrom(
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

/** The one slot a model has a say over, which is the sentence explaining the timing. */
const WEATHER_CLAUSE_SLOT = 'connective_weather_clause';

/**
 * The reason this job is being asked for now, or null where the template writes
 * none.
 *
 * It is the task's own stored clause rather than a sentence built here. The
 * clause is the one slot a model is ever allowed to settle, so it is also the
 * one piece of a task that has to be quotable back exactly as it was stored.
 */
function whyNowFrom(task: Task): string | null {
  const clause = task.slot_values[WEATHER_CLAUSE_SLOT];
  return typeof clause === 'string' ? clause : null;
}

/**
 * The instruction, with the timing sentence taken out of it.
 *
 * Every template opens its instructions with the connective clause, and this
 * screen draws that clause behind the "Why now?" control instead. Left in both
 * places the gardener reads the same sentence twice, once as an instruction and
 * once as a reason, which is what teaches them that the disclosure is not worth
 * opening.
 *
 * Joined into one paragraph rather than kept as lines, because the design
 * system is explicit that the instruction is one continuous thing to do: a
 * numbered list implies steps that can be done on separate days, and these
 * cannot.
 */
function instructionFrom(task: Task, whyNow: string | null): string {
  return task.instructions
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line !== whyNow)
    .join(' ');
}

/** Everything the detail screen draws, and nothing it has to work out itself. */
export interface TaskDetail {
  readonly task: Task;
  /** The same bar the card carries, or null once the window has closed. */
  readonly bar: WindowBar | null;
  /** The whole instruction, with the timing sentence lifted out of it. */
  readonly instruction: string;
  /** Every figure the record holds for this job, in the fixed order. */
  readonly figures: readonly TableFigure[];
  /** The named action behind the figures, or null where the job has no technique. */
  readonly technique: TaskTechnique | null;
  /** The timing, in the words the task was written with, or null. */
  readonly whyNow: string | null;
  /**
   * What the primary at the foot of the screen says, in the job's own words.
   *
   * Decided here rather than in the screen for the reason every other value on
   * this interface is: the screen draws what this module decides. See
   * `jobPrimaryLabel`, which is where the wording and the captain's decision
   * behind it are written down.
   */
  readonly primaryLabel: string;
}

/** The planting a task belongs to, and through it the crop record behind it. */
function cropFor(season: Season, candidate: TaskCandidate): CropRecord | null {
  const space = spaceIn(season, candidate.garden_space_id);
  const planting = space?.plantings.find((row) => row.id === candidate.planting_id);
  if (planting === undefined) return null;
  return season.crops.get(planting.crop_slug) ?? null;
}

/** The candidate a task was written from, which is what carries the justification. */
function candidateFor(season: Season, task: Task): TaskCandidate | null {
  for (const day of season.days) {
    const found = day.released.find((candidate) => candidate.id === task.candidate_id);
    if (found !== undefined) return found;
  }
  return null;
}

/**
 * Builds the detail view for one job.
 *
 * A task with no candidate behind it and one whose crop has no curated record
 * both draw the screen without a figures table. Neither can happen for a seeded
 * season, because the generator refuses to write either, and both are answered
 * here rather than asserted: a missing record is not a reason to refuse the
 * gardener the instruction, the reason and the success criterion, which are the
 * other four fifths of the screen.
 *
 * @param season - The season the task came out of.
 * @param task - The released task, already written in the gardener's units.
 * @param at - The instant the day is being drawn at.
 * @param units - The gardener's two unit settings.
 * @returns Everything the screen draws.
 */
export function taskDetail(
  season: Season,
  task: Task,
  at: Date,
  units: UnitPreferences,
): TaskDetail {
  const candidate = candidateFor(season, task);
  const crop = candidate === null ? null : cropFor(season, candidate);
  const whyNow = whyNowFrom(task);
  const family = familyOf(task.template_id);
  return {
    task,
    bar: windowBar(task, at),
    instruction: instructionFrom(task, whyNow),
    figures:
      candidate === null || crop === null
        ? []
        : figuresFrom(candidate.justification.crop_fields, crop, family, units),
    technique: techniqueFor(task.template_id),
    whyNow,
    primaryLabel: jobPrimaryLabel(family),
  };
}
