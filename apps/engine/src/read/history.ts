import { watersThePlant, type TaskFamily } from '@trellis/domain';
import { TEMPLATES_BY_ID } from '@trellis/task-engine';
import { z } from 'zod';

import { readRows, type EngineClient } from '../supabase.js';
import { calendarDayIn } from '../timezone.js';

/**
 * What a planting has already had done to it, read off the task history.
 *
 * Three fields the design already names on a planting have no column yet:
 * `last_watered_on`, `hardening_off_days_done` and `last_hardened_off_on`
 * arrive with the slice that first writes a planting at run time. They are not
 * guessed here and they are not left empty either, because the answer is
 * already in the database: a completed watering task carries the day the
 * gardener says they watered, in `task_status_events.effective_at`, which is
 * the same fact the column will hold.
 *
 * Deriving it is the rule this repository already states: read the value the
 * upstream system computed rather than substituting a constant. The day the
 * columns land, this file is what gets deleted.
 *
 * The phone does the same fold off its own answer log, through
 * `plantingAfterWatering` in the engine and `season/watered.ts` in the app, and
 * both sides read `WATERS_THE_PLANT_BY_FAMILY` in the domain rather than each
 * carrying a list of the watering families. This file carried such a list until
 * 21 August 2026, which is what made a fourth watering family a thing one side
 * could be told about and the other could not.
 */

/** The family whose completion means one day of the hardening-off run was done. */
const HARDENING_FAMILY: TaskFamily = 'harden_off';

/** One completed task, with the day the gardener says the work happened. */
const completedTaskSchema = z.object({
  planting_id: z.uuid().nullable(),
  template_id: z.string().min(1),
  task_status_events: z.array(
    z.object({ to_status: z.string().min(1), effective_at: z.string().min(1) }),
  ),
});

/** What the pass knows about each planting's past, keyed on the planting. */
export interface PlantingHistory {
  /** The last day a watering job for this planting was completed. */
  readonly lastWateredOn: ReadonlyMap<string, string>;
  /** How many days of the hardening-off run have been confirmed. */
  readonly hardeningOffDaysDone: ReadonlyMap<string, number>;
  /** The last day one of those was confirmed. */
  readonly lastHardenedOffOn: ReadonlyMap<string, string>;
}

/** One completed job, reduced to the three things the history is built from. */
export interface Completion {
  readonly plantingId: string;
  /**
   * The family of the job, resolved through the template catalogue.
   *
   * The family rather than a bare string, so `watersThePlant` below can be the
   * domain's own reader rather than a set of three strings kept here. A template
   * the catalogue no longer holds produces no completion at all, which is the
   * same soft reading `familyRecordedBy` in the engine takes of a renamed one.
   */
  readonly family: TaskFamily;
  readonly day: string;
}

/**
 * The day a completed task was completed on, in the garden's own calendar.
 *
 * `effective_at` is when the work happened and `occurred_at` is when we heard,
 * and everything downstream reads the first, which is the whole point of the
 * schema carrying both.
 */
function completionDay(
  events: readonly { to_status: string; effective_at: string }[],
  timeZone: string,
): string | null {
  const completed = events.find((event) => event.to_status === 'completed');
  return completed === undefined ? null : calendarDayIn(timeZone, new Date(completed.effective_at));
}

/** One row of the read, reduced to a completion, or nothing where it is not one. */
function completionFrom(
  row: z.infer<typeof completedTaskSchema>,
  timeZone: string,
): Completion | null {
  const family = TEMPLATES_BY_ID.get(row.template_id)?.family;
  const day = completionDay(row.task_status_events, timeZone);
  if (row.planting_id === null || family === undefined || day === null) return null;
  return { plantingId: row.planting_id, family, day };
}

/** The latest day per planting, over the completions a predicate accepts. */
function latestDayBy(
  completions: readonly Completion[],
  matches: (family: TaskFamily) => boolean,
): ReadonlyMap<string, string> {
  const latest = new Map<string, string>();
  for (const completion of completions.filter((row) => matches(row.family))) {
    const held = latest.get(completion.plantingId);
    if (held === undefined || completion.day > held)
      latest.set(completion.plantingId, completion.day);
  }
  return latest;
}

/** How many completions per planting, over the completions a predicate accepts. */
function countBy(
  completions: readonly Completion[],
  matches: (family: TaskFamily) => boolean,
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const completion of completions.filter((row) => matches(row.family))) {
    counts.set(completion.plantingId, (counts.get(completion.plantingId) ?? 0) + 1);
  }
  return counts;
}

/**
 * Builds the history from the completions a space has recorded.
 *
 * Separated from the read so it can be tested without a database, which matters
 * because the arithmetic here is the part that decides whether a plant is
 * watered again today.
 *
 * @param completions - Every completed task in the space, oldest first or not.
 * @returns What each planting has had done to it.
 */
export function historyFrom(completions: readonly Completion[]): PlantingHistory {
  const isHardening = (family: TaskFamily): boolean => family === HARDENING_FAMILY;
  return {
    lastWateredOn: latestDayBy(completions, watersThePlant),
    hardeningOffDaysDone: countBy(completions, isHardening),
    lastHardenedOffOn: latestDayBy(completions, isHardening),
  };
}

/**
 * Reads what has already been done in one garden space.
 *
 * @param client - The database client.
 * @param spaceId - The space.
 * @param timeZone - The garden's own timezone, which its dates are filed in.
 * @returns The history.
 */
export async function readPlantingHistory(
  client: EngineClient,
  spaceId: string,
  timeZone: string,
): Promise<PlantingHistory> {
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select('planting_id,template_id,task_status_events(to_status,effective_at)')
        .eq('garden_space_id', spaceId)
        .eq('status', 'completed'),
    completedTaskSchema,
  );
  const completions = rows
    .map((row) => completionFrom(row, timeZone))
    .filter((row): row is Completion => row !== null);
  return historyFrom(completions);
}
