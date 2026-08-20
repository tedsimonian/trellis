import {
  REPEAT_BY_FAMILY,
  withJobDone,
  type JobDone,
  type Planting,
  type TaskFamily,
} from '@trellis/domain';

import { TEMPLATES_BY_ID } from './templates.js';

/**
 * A job that only ever happens once to a plant, and how the engine knows.
 *
 * A rule stops firing when answering it changes the garden in a way the rule
 * itself reads. Most of them do that already: a sowing writes a status, an
 * observation writes a stage, a hardening-off day counts a day, an acquisition
 * writes a supply mark. Staking wrote nothing at all, so `ruleSupport` fired
 * every seven days from the day the plant was tall enough until the season
 * ended, and every card was answered Done.
 *
 * So this is the missing half of the pattern `planting_supply_marks` and
 * `plantings.ended_at` already set: the answer writes a fact on the garden and
 * the fact is what silences the rule. It is stated once here rather than inside
 * `ruleSupport`, and it is read off `REPEAT_BY_FAMILY` rather than off a list of
 * families kept beside it, so a family added to `data/enums/task_family.yaml`
 * has to declare which of the three it is before the compile passes. That is
 * what makes the next one-time family correct by construction.
 *
 * Only `once_per_planting` is read here. A family whose act is one-time but
 * whose rule already reads a fact of its own is `once_and_already_settled`, and
 * writing a second record of the same thing would be a second answer to one
 * question.
 *
 * The record keys on the template and the gate keys on the family, which is the
 * same split `tasks` already keeps: the template is what a job was written from
 * and `familyOf` is the one definition of which family that is. Two templates
 * can be one job in different words - planting out into a bed and planting out
 * under glass are `transplant.plant_out` and `transplant.plant_out_greenhouse` -
 * and a gate keyed on the template would let the second through after the first.
 */

/**
 * The family behind a template, or null where the catalogue no longer holds it.
 *
 * Soft rather than `familyOf`, which throws, because this reads a record the
 * gardener wrote in an earlier season. A template that has since been renamed
 * out of the catalogue is a job nobody can name any more, and the honest answer
 * is to let the rule offer it again rather than to end the pass.
 *
 * @param row - One recorded job.
 * @returns The family, or null.
 */
function familyRecordedBy(row: Pick<JobDone, 'template_id'>): TaskFamily | null {
  return TEMPLATES_BY_ID.get(row.template_id)?.family ?? null;
}

/**
 * Whether this family's job has already been done to this plant.
 *
 * False for every family that repeats, whatever the plant records, because a
 * recurring job is never settled by having been done once.
 *
 * @param planting - The plant.
 * @param family - The family of the job being considered.
 * @returns True when the job is one-time and the gardener has already done it.
 */
export function oneTimeJobIsDone(planting: Planting, family: TaskFamily): boolean {
  if (REPEAT_BY_FAMILY[family] !== 'once_per_planting') return false;
  return (planting.jobs_done ?? []).some((row) => familyRecordedBy(row) === family);
}

/**
 * The plant, with a finished one-time job written on it.
 *
 * The engine's own move beside the rule that raised the card, for the reason
 * `plantingAfterSowing` and `plantingAfterHardeningDay` are: the scripted
 * gardener in the season simulator and the real one on the phone have to mean
 * the same thing by finishing a job, and two spellings of that would be two
 * different gardens.
 *
 * A job of a repeating family hands the same plant back untouched, so a caller
 * can fold every answer through this without asking first.
 *
 * @param planting - The plant as it stands.
 * @param templateId - The template the answered job was written from.
 * @param on - The day the work happened, as a calendar date.
 * @returns The plant, with the job recorded where the job is a one-time one.
 */
export function plantingAfterOneTimeJob(
  planting: Planting,
  templateId: string,
  on: string,
): Planting {
  const family = familyRecordedBy({ template_id: templateId });
  if (family === null || REPEAT_BY_FAMILY[family] !== 'once_per_planting') return planting;
  return withJobDone(planting, templateId, on);
}
